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
  getPageBySlug, getProductById, createOrder, getUserById,
  findRecentOrderByPhoneForUser,
} from '@/lib/store';
import { getSubscriptionStatus } from '@/lib/billing';
import {
  normalizeBdPhone, getProtectionSettings, evaluateProtection,
} from '@/lib/order-protection';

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

  const product = page.productId ? await getProductById(page.productId) : null;
  const qty = Math.max(1, Number(body.quantity) || 1);
  const items = product
    ? [{ productId: product.id, name: product.name, price: product.price, quantity: qty }]
    : [];
  const subtotal = product ? product.price * qty : 0;
  const order = await createOrder({
    userId: page.userId, pageId: page.id, productId: product?.id || null,
    customerName: body.customerName, phone, address: body.address,
    quantity: qty, total: subtotal,
    items, subtotal, deliveryCharge: 0, ip,
  });
  return NextResponse.json({ ok: true, orderId: order.id });
}
