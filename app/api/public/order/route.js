// Public order form endpoint — resolves the page by slug, credits the
// order to that page's tenant, and refuses locked subscriptions.
//
// Phase 6A: the tenant's Order Protection gate (ported from the demo,
// per-tenant scoped) runs before the order is saved — IP blocklist,
// BD phone validation, same-phone cooldown — and the order record now
// carries an items snapshot + subtotal/delivery split + request IP
// for the invoice, CSV export and courier send.
//
// Phase 10: the demo's full checkout — the request may carry
// MULTIPLE lines ({ items: [{ productId, quantity, variants }] },
// the legacy single-line shape still works), and the delivery area
// + the page's free-delivery rule are recomputed here too. Every
// taka is recomputed server-side (lib/checkout.js); any total a
// client sends is ignored by construction.
import { NextResponse } from 'next/server';
import {
  getPageBySlug, listProductsByUser, createOrder, getUserById,
  listPagesByUser, listOrdersByUser,
  findRecentOrderByPhoneForUser,
  getIncompleteLeadBySessionForUser, findIncompleteLeadByPhoneForUser,
  updateIncompleteLeadForUser,
} from '@/lib/store';
import { orderableProducts } from '@/lib/products';
import { getPageDelivery, priceOrderLines, computeDelivery } from '@/lib/checkout';
import { getSubscriptionStatus } from '@/lib/billing';
import {
  normalizeBdPhone, getProtectionSettings, evaluateProtection,
} from '@/lib/order-protection';
import { getIncompleteSettings } from '@/lib/incomplete';
import {
  getPageSettings, applyProductOptions, selectionViolation,
  validateCheckoutSubmission,
} from '@/lib/page-settings';
import { maybeSendInstantPurchase } from '@/lib/marketing';
import { getSettings } from '@/lib/settings';
import { effectivePlan, orderUsage } from '@/lib/packages';

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const page = await getPageBySlug(body.slug || '');
  if (!page) return NextResponse.json({ error: 'পেজ পাওয়া যায়নি।' }, { status: 404 });
  const owner = await getUserById(page.userId);
  if (!owner || getSubscriptionStatus(owner) === 'locked') {
    return NextResponse.json({ error: 'এই পেজটির মেয়াদ শেষ হয়ে গেছে।' }, { status: 410 });
  }
  // Phase 29: the page's checkout form config decides which fields
  // exist and which are required — validated HERE, server-side, so
  // a required custom field cannot be skipped from the browser.
  // Pages without settings keep the classic নাম/ফোন/ঠিকানা required.
  // Phase 44: order-limit hard stop only beyond limit+50 grace.
  // Page stays up; customer sees an upgrade/contact notice.
  {
    const [settings, ownerPages, ownerOrders] = await Promise.all([
      getSettings(), listPagesByUser(owner.id), listOrdersByUser(owner.id),
    ]);
    const plan = effectivePlan(owner, settings.packages, ownerPages.length);
    if (orderUsage(owner, ownerOrders, plan).blocked) {
      return NextResponse.json({
        error: 'দুঃখিত, এই মুহূর্তে নতুন অর্ডার নেওয়া যাচ্ছে না। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন বা সরাসরি যোগাযোগ করুন।',
        errorCode: 'ORDER_LIMIT',
      }, { status: 403 });
    }
  }
  const pageSettings = getPageSettings(page);
  const submission = validateCheckoutSubmission(pageSettings, body);
  if (!submission.ok) {
    return NextResponse.json({ error: submission.error }, { status: 400 });
  }

  // --- Order Protection gate (per-tenant: config AND cooldown lookup
  // are this shop owner's only — another shop's orders never block).
  // A page whose phone field is off/optional-and-empty has no number
  // to validate or cool down; the IP blocklist still applies.
  const phone = normalizeBdPhone(submission.phone);
  const protection = getProtectionSettings(owner);
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null;
  let hasRecentOrder = false;
  if (protection.enabled && protection.cooldownEnabled) {
    const since = new Date(Date.now() - protection.cooldownHours * 3600 * 1000).toISOString();
    hasRecentOrder = !!(await findRecentOrderByPhoneForUser(owner.id, phone, since));
  }
  const verdict = evaluateProtection({
    protection: phone ? protection
      : { ...protection, numberValidation: false, cooldownEnabled: false },
    phone, ip, hasRecentOrder,
  });
  if (verdict) {
    const payload = { error: verdict.error };
    if (verdict.errorCode) {
      payload.errorCode = verdict.errorCode;
      payload.supportPhone = verdict.supportPhone || '';
    }
    return NextResponse.json(payload, { status: verdict.status });
  }

  // Phase 9/10: price the cart from the page's sellable products —
  // attached list when present, else the legacy single product —
  // with the variation + offer-price recompute in lib/products.js /
  // lib/checkout.js. The client's productId/variants/quantity (per
  // line) are the only inputs; a product the page does not sell,
  // or a missing/invalid variant choice, is a 400 with the demo's
  // Bangla wording. Request shapes (the demo's /api/order parity):
  //   lines:  { items: [{ productId, quantity, variants? }, ...] }
  //   legacy: { productId, quantity, variants? }
  const sellable = applyProductOptions(
    orderableProducts(page, await listProductsByUser(page.userId)), pageSettings);
  const rawLines = Array.isArray(body.items) && body.items.length
    ? body.items
    : [{ productId: body.productId, variants: body.variants, quantity: body.quantity }];
  const selError = selectionViolation(pageSettings, rawLines);
  if (selError) {
    return NextResponse.json({ error: selError }, { status: 400 });
  }
  const priced = priceOrderLines(sellable, rawLines);
  if (!priced.ok) {
    return NextResponse.json({ error: priced.error }, { status: 400 });
  }

  // Delivery: the page's own area charges + free-delivery rule,
  // recomputed from the priced cart. No areaId (pre-Phase-10 forms)
  // keeps the legacy behaviour — no area, no charge.
  const delivery = getPageDelivery(page);
  const dc = computeDelivery(delivery, {
    lines: priced.lines, subtotal: priced.subtotal, areaId: body.areaId,
  });
  if (!dc.ok) {
    return NextResponse.json({ error: dc.error }, { status: 400 });
  }
  const total = priced.subtotal + dc.deliveryCharge;
  // Phase 22: Meta browser identifiers ride with the order (owner's
  // WordPress logic) so a later confirmed-Purchase CAPI event can
  // match the ad click. Read from the Cookie header — the order
  // form posts same-origin, so _fbp/_fbc arrive automatically.
  const cookieHeader = req.headers.get('cookie') || '';
  const cookieVal = (name) => {
    const hit = cookieHeader.split(';').map((c) => c.trim())
      .find((c) => c.startsWith(`${name}=`));
    return hit ? decodeURIComponent(hit.slice(name.length + 1)).slice(0, 500) : null;
  };
  const order = await createOrder({
    userId: page.userId, pageId: page.id,
    productId: priced.lines[0]?.product?.id || null,
    customerName: submission.customerName, phone, address: submission.address,
    customFields: submission.customFields,
    quantity: priced.totalQty, total,
    items: priced.items, subtotal: priced.subtotal,
    deliveryCharge: dc.deliveryCharge, ip,
    fbp: cookieVal('_fbp'), fbc: cookieVal('_fbc'),
    userAgent: (req.headers.get('user-agent') || '').slice(0, 500) || null,
  });

  // Phase 22 instant mode: server CAPI twin of the thank-you browser
  // Purchase (same event_id → Meta dedupes). Confirmed mode sends
  // nothing here. Best-effort — never affects the placed order.
  await maybeSendInstantPurchase(owner, order).catch(() => {});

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

  // Phase 10: the thank-you summary (the demo's sessionStorage
  // model) — the form stores it and navigates to the thank-you
  // route, which renders ONLY a summary whose slug matches. The
  // summary is built here from server-computed values, never from
  // anything the client claimed.
  return NextResponse.json({
    ok: true, orderId: order.id,
    summary: {
      orderId: order.id, slug: page.slug, shopName: owner.shopName || '',
      createdAt: order.createdAt || new Date().toISOString(),
      customerName: submission.customerName || '', phone: phone || '',
      address: submission.address || '', customFields: submission.customFields || [],
      paymentMethod: 'ক্যাশ অন ডেলিভারি',
      items: priced.items, subtotal: priced.subtotal,
      deliveryCharge: dc.deliveryCharge, total,
      savings: priced.savings, areaLabel: dc.area?.label || '',
    },
  });
}
