// Phase 40 — demo order from a template preview page. Full customer
// experience (checkout → thank-you) with NO tenant behind it: priced
// from the preview demo product, saved flagged demo:true in the
// settings record (lib/demo-orders.js), auto-deleted after 24h.
// Never touches saas_orders or any tenant data.
import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { TEMPLATES } from '@/lib/templates';
import { getPreviewData } from '@/lib/preview-data';
import { getPageDelivery, priceOrderLines, computeDelivery } from '@/lib/checkout';
import { normalizeBdPhone } from '@/lib/order-protection';
import { addDemoOrder, listDemoOrders } from '@/lib/settings';

const err = (m, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const template = TEMPLATES.find((t) => t.id === body.templateId && !t.hiddenFromPicker);
  if (!template) return err('টেমপ্লেট পাওয়া যায়নি।', 404);
  const customerName = String(body.customerName || '').trim().slice(0, 120);
  const address = String(body.address || '').trim().slice(0, 400);
  const phone = normalizeBdPhone(body.phone);
  if (!customerName) return err('আপনার নাম লিখুন।');
  if (!/^01[3-9]\d{8}$/.test(phone)) return err('সঠিক মোবাইল নম্বর লিখুন।');
  if (!address) return err('আপনার ঠিকানা লিখুন।');

  // Light abuse guard: same phone demo-ordering repeatedly.
  const recent = (await listDemoOrders())
    .filter((o) => o.phone === phone
      && Date.now() - new Date(o.createdAt).getTime() < 3600 * 1000);
  if (recent.length >= 5) return err('অনেকবার ডেমো অর্ডার হয়েছে — কিছুক্ষণ পর আবার চেষ্টা করুন।', 429);

  const demo = getPreviewData(template.id);
  const rawLines = Array.isArray(body.items) && body.items.length
    ? body.items
    : [{ productId: body.productId, variants: body.variants, quantity: body.quantity }];
  const priced = priceOrderLines([demo.product], rawLines);
  if (!priced.ok) return err(priced.error);
  const delivery = getPageDelivery({ delivery: demo.delivery });
  const dc = computeDelivery(delivery, {
    lines: priced.lines, subtotal: priced.subtotal, areaId: body.areaId,
  });
  if (!dc.ok) return err(dc.error);
  const total = priced.subtotal + dc.deliveryCharge;
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null;
  const order = await addDemoOrder({
    id: randomUUID(),
    templateId: template.id, templateName: template.name,
    customerName, phone, address,
    items: priced.items, quantity: priced.totalQty,
    subtotal: priced.subtotal, deliveryCharge: dc.deliveryCharge, total, ip,
    createdAt: new Date().toISOString(),
  });
  return NextResponse.json({
    ok: true, orderId: order.id, demo: true,
    summary: {
      orderId: order.id, slug: `preview-${template.id}`, shopName: demo.shopName,
      createdAt: order.createdAt, customerName, phone, address,
      customFields: [], paymentMethod: 'ক্যাশ অন ডেলিভারি',
      items: priced.items, subtotal: priced.subtotal,
      deliveryCharge: dc.deliveryCharge, total,
      savings: priced.savings, areaLabel: dc.area?.label || '',
    },
  });
}
