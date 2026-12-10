// Public order form endpoint — resolves the page by slug, credits the
// order to that page's tenant, and refuses locked subscriptions.
//
// Phase 6A: the tenant's Order Protection gate (ported from the demo,
// per-tenant scoped) runs before the order is saved — IP blocklist,
// BD phone validation, same-phone cooldown — and the order record now
// carries an items snapshot + subtotal/delivery split + request IP
// for the invoice, CSV export and courier send.
import { NextResponse } from 'next/server';
import {
  getPageBySlug, listProductsByUser, createOrder, getUserById,
  findRecentOrderByPhoneForUser,
  getIncompleteLeadBySessionForUser, findIncompleteLeadByPhoneForUser,
  updateIncompleteLeadForUser,
} from '@/lib/store';
import { orderableProducts, priceOrderLine } from '@/lib/products';
import { getSubscriptionStatus } from '@/lib/billing';
import {
  normalizeBdPhone, getProtectionSettings, evaluateProtection,
} from '@/lib/order-protection';
import { getIncompleteSettings } from '@/lib/incomplete';

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const page = await getPageBySlug(body.slug || '');
  if (!page) return NextResponse.json({ error: 'পেজ পাওয়া যায়নি।' }, { status: 404 });
  const owner = await getUserById(page.userId);
  if (!owner || getSubscriptionStatus(owner) === 'locked') {
    return NextResponse.json({ error: 'এই পেজটির মেয়াদ শেষ হয়ে গেছে।' }, { status: 410 });
  }
  if (!body.customerName || !body.phone || !body.address) {
    return NextResponse.json({ error: 'নাম, মোবাইল নম্বর ও ঠিকানা দিন।' }, { status: 400 });
  }

  // --- Order Protection gate (per-tenant: config AND cooldown lookup
  // are this shop owner's only — another shop's orders never block).
  const phone = normalizeBdPhone(body.phone);
  const protection = getProtectionSettings(owner);
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null;
  let hasRecentOrder = false;
  if (protection.enabled && protection.cooldownEnabled) {
    const since = new Date(Date.now() - protection.cooldownHours * 3600 * 1000).toISOString();
    hasRecentOrder = !!(await findRecentOrderByPhoneForUser(owner.id, phone, since));
  }
  const verdict = evaluateProtection({ protection, phone, ip, hasRecentOrder });
  if (verdict) {
    const payload = { error: verdict.error };
    if (verdict.errorCode) {
      payload.errorCode = verdict.errorCode;
      payload.supportPhone = verdict.supportPhone || '';
    }
    return NextResponse.json(payload, { status: verdict.status });
  }

  // Phase 9: price the line from the page's sellable products —
  // attached list when present, else the legacy single product —
  // with the variation + offer-price recompute in lib/products.js.
  // The client's productId/variants/quantity are the only inputs;
  // a product the page does not sell, or a missing/invalid variant
  // choice, is a 400 with the demo's Bangla wording.
  const sellable = orderableProducts(page, await listProductsByUser(page.userId));
  const priced = priceOrderLine(sellable, {
    productId: body.productId, variants: body.variants, quantity: body.quantity,
  });
  if (!priced.ok) {
    return NextResponse.json({ error: priced.error }, { status: 400 });
  }
  const order = await createOrder({
    userId: page.userId, pageId: page.id, productId: priced.product?.id || null,
    customerName: body.customerName, phone, address: body.address,
    quantity: priced.quantity, total: priced.subtotal,
    items: [priced.item], subtotal: priced.subtotal, deliveryCharge: 0, ip,
  });

  // Phase 6B: Incomplete Orders auto-conversion (the demo's
  // two-layer match — session first, phone as fallback), scoped to
  // THIS tenant. Best-effort throughout: a conversion failure never
  // affects the placed order.
  try {
    if (getIncompleteSettings(owner).enabled) {
      let lead = body.sessionId
        ? await getIncompleteLeadBySessionForUser(owner.id, String(body.sessionId))
        : null;
      if (!lead || lead.status !== 'pending') {
        lead = await findIncompleteLeadByPhoneForUser(owner.id, phone);
      }
      if (lead && lead.status === 'pending') {
        await updateIncompleteLeadForUser(lead.id, owner.id, {
          status: 'converted', convertedOrderId: order.id,
        });
      }
    }
  } catch { /* conversion is a nice-to-have; the order already stands */ }

  return NextResponse.json({ ok: true, orderId: order.id });
}
