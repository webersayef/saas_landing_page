// Checkout semantics (Phase 10) — PURE module (no next/*, no
// store), shared by the public order/capture endpoints, the page
// editor and the tests. Ported from the Next.js landing system's
// checkout model (lib/catalog.js areasFromSettings /
// freeDeliveryFromPage / isFreeDelivery + components/
// CheckoutForm.js totals), adapted to the SaaS page record:
//
//   page.delivery = {
//     inside, outside,          — taka charges per delivery area
//     freeDelivery: {
//       enabled, type: 'qty' | 'amount' | 'product',
//       threshold,              — qty count / taka subtotal
//       productIds: [],         — for type 'product'
//     },
//   } | null                    — null = platform defaults (60/120,
//                                 no free-delivery rule)
//
// Line pricing itself stays in lib/products.js (priceOrderLine) —
// this module prices a whole multi-line cart, applies the page's
// delivery area + free-delivery rule and computes the summary the
// checkout shows (subtotal / delivery / savings / total). The
// server recomputes everything from these helpers; client totals
// are never read.
import { priceOrderLine } from './products.js';

// The demo's two delivery areas (lib/products.js DELIVERY_AREAS).
export const DELIVERY_AREAS = [
  { id: 'inside', label: 'ঢাকার ভিতরে', charge: 60 },
  { id: 'outside', label: 'ঢাকার বাইরে', charge: 120 },
];

const MAX_CHARGE = 100000;
const MAX_THRESHOLD = 10000000;

function cleanCharge(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= MAX_CHARGE ? n : fallback;
}

function cleanThreshold(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= MAX_THRESHOLD ? n : 0;
}

// The page's effective delivery config — ALWAYS returns the full
// shape (defaults filled), so renderers and endpoints never branch
// on missing data. A stored rule only counts as enabled when it
// can actually trigger (demo freeDeliveryFromPage rule): qty /
// amount need threshold > 0, product needs ≥ 1 chosen product.
export function getPageDelivery(page) {
  const d = page?.delivery && typeof page.delivery === 'object' ? page.delivery : {};
  const areas = DELIVERY_AREAS.map((a) => ({
    ...a,
    charge: cleanCharge(a.id === 'inside' ? d.inside : d.outside, a.charge),
  }));
  const f = d.freeDelivery && typeof d.freeDelivery === 'object' ? d.freeDelivery : {};
  const type = ['amount', 'product'].includes(f.type) ? f.type : 'qty';
  const threshold = cleanThreshold(f.threshold);
  const productIds = (Array.isArray(f.productIds) ? f.productIds : [])
    .map((x) => String(x || '')).filter(Boolean);
  const enabled = f.enabled === true
    && (type === 'product' ? productIds.length > 0 : threshold > 0);
  return { areas, freeDelivery: { enabled, type, threshold, productIds } };
}

// Validate + normalise the page editor's delivery payload.
// `ownProductIds` = the page owner's product ids — a 'product'
// free-delivery rule may only name the owner's own products.
// Returns { ok, delivery } (the storable shape) or { ok:false,
// error } with a Bangla message.
export function cleanDeliveryInput(input, ownProductIds = []) {
  const b = input && typeof input === 'object' ? input : {};
  const inside = cleanCharge(b.inside, NaN);
  const outside = cleanCharge(b.outside, NaN);
  if (!Number.isInteger(inside) || !Number.isInteger(outside)) {
    return { ok: false, error: 'ডেলিভারি চার্জ সঠিক সংখ্যা হতে হবে (০ বা তার বেশি)।' };
  }
  const f = b.freeDelivery && typeof b.freeDelivery === 'object' ? b.freeDelivery : {};
  const type = ['amount', 'product'].includes(f.type) ? f.type : 'qty';
  const threshold = cleanThreshold(f.threshold);
  const own = new Set((ownProductIds || []).map(String));
  const productIds = [...new Set(
    (Array.isArray(f.productIds) ? f.productIds : []).map((x) => String(x)),
  )].filter((id) => own.has(id)).slice(0, 50);
  const enabled = f.enabled === true;
  if (enabled && type !== 'product' && threshold <= 0) {
    return { ok: false, error: 'ফ্রি ডেলিভারি চালু থাকলে সীমা (threshold) ০-এর বেশি হতে হবে।' };
  }
  if (enabled && type === 'product' && !productIds.length) {
    return { ok: false, error: 'প্রোডাক্ট-ভিত্তিক ফ্রি ডেলিভারির জন্য অন্তত একটি প্রোডাক্ট বাছুন।' };
  }
  return {
    ok: true,
    delivery: {
      inside, outside,
      freeDelivery: { enabled, type, threshold, productIds },
    },
  };
}

// Does this cart earn free delivery? (Demo isFreeDelivery port.)
// `lines` = priced lines ({ product, quantity }), subtotal in taka.
export function isFreeDelivery(rule, lines, subtotal) {
  if (!rule || !rule.enabled) return false;
  if (rule.type === 'amount') return subtotal >= rule.threshold;
  if (rule.type === 'product') {
    const ids = Array.isArray(rule.productIds) ? rule.productIds : [];
    if (!ids.length) return false;
    return (lines || []).some((l) => l?.product && ids.includes(String(l.product.id)));
  }
  const qty = (lines || []).reduce((s, l) => s + (Number(l.quantity) || 0), 0);
  return qty >= rule.threshold;
}

// Price a whole cart: `rawLines` = [{ productId, variants,
// quantity }] — the ONLY client inputs; any price/total fields a
// client sends are ignored by construction (priceOrderLine reads
// none of them). `products` = the page's orderable products.
// Returns { ok, lines, items, subtotal, totalQty, savings } where
// savings = Σ max(0, regularPrice − unitPrice) × qty (the demo's
// "মোট সাশ্রয়": variant deltas count against the regular price),
// or { ok:false, error } from the first failing line.
export function priceOrderLines(products, rawLines) {
  const raws = Array.isArray(rawLines) ? rawLines : [];
  if (!raws.length) return { ok: false, error: 'কোনো প্রোডাক্ট বাছাই করা হয়নি।' };
  if (raws.length > 20) return { ok: false, error: 'একসাথে এতগুলো প্রোডাক্ট অর্ডার করা যাবে না।' };
  const lines = [];
  let subtotal = 0;
  let totalQty = 0;
  let savings = 0;
  for (const raw of raws) {
    const priced = priceOrderLine(products, {
      productId: raw?.productId, variants: raw?.variants, quantity: raw?.quantity,
    });
    if (!priced.ok) return priced;
    lines.push(priced);
    subtotal += priced.subtotal;
    totalQty += priced.quantity;
    const d = (Number(priced.product?.regularPrice) || 0) - priced.unitPrice;
    if (d > 0) savings += d * priced.quantity;
  }
  return {
    ok: true,
    lines,
    items: lines.map((l) => l.item),
    subtotal,
    totalQty,
    savings,
  };
}

// Resolve the delivery charge for a priced cart against the
// page's effective delivery config. `areaId` null/undefined =
// legacy request (pre-Phase-10 forms sent no area) → no area, no
// charge, exactly the old behaviour. A present-but-unknown areaId
// is an error — the caller turns it into a 400.
export function computeDelivery(delivery, { lines, subtotal, areaId } = {}) {
  if (areaId === undefined || areaId === null || areaId === '') {
    return { ok: true, area: null, deliveryCharge: 0, freeApplied: false };
  }
  const area = (delivery?.areas || []).find((a) => a.id === String(areaId)) || null;
  if (!area) return { ok: false, error: 'ডেলিভারি এলাকা সিলেক্ট করুন।' };
  const freeApplied = isFreeDelivery(delivery?.freeDelivery, lines, subtotal);
  return { ok: true, area, deliveryCharge: freeApplied ? 0 : area.charge, freeApplied };
}

/* ---------------- thank-you (demo sessionStorage model) ------- */

// The order POST response carries a `summary`; the form stores it
// in sessionStorage and navigates to the thank-you route, which
// renders ONLY a summary whose slug matches the page being viewed
// — another shop's leftover summary (same browser, different tab)
// is never shown, and nothing is ever fetched by order id, so no
// customer's order can be enumerated or leaked. Returns the
// normalised summary or null.
export function thankYouSummaryFor(raw, slug) {
  let data = raw;
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw); } catch { return null; }
  }
  if (!data || typeof data !== 'object') return null;
  if (!slug || data.slug !== slug) return null;
  if (!data.orderId || typeof data.orderId !== 'string') return null;
  const items = (Array.isArray(data.items) ? data.items : [])
    .filter((it) => it && typeof it === 'object' && it.name)
    .map((it) => ({
      name: String(it.name),
      variant: it.variant ? String(it.variant) : '',
      price: Math.max(0, Number(it.price) || 0),
      quantity: Math.max(1, Number(it.quantity) || 1),
    }));
  if (!items.length) return null;
  return {
    orderId: data.orderId,
    slug,
    shopName: String(data.shopName || ''),
    // Phase 35 order-details card. All optional so summaries stored
    // by older checkout builds still render.
    createdAt: typeof data.createdAt === 'string' ? data.createdAt.slice(0, 40) : '',
    customerName: String(data.customerName || '').slice(0, 200),
    phone: String(data.phone || '').slice(0, 40),
    address: String(data.address || '').slice(0, 500),
    paymentMethod: String(data.paymentMethod || 'ক্যাশ অন ডেলিভারি').slice(0, 80),
    customFields: (Array.isArray(data.customFields) ? data.customFields : [])
      .filter((f) => f && typeof f === 'object' && f.label && f.value)
      .slice(0, 20)
      .map((f) => ({
        label: String(f.label).slice(0, 80),
        value: String(f.value).slice(0, 500),
      })),
    items,
    subtotal: Math.max(0, Number(data.subtotal) || 0),
    deliveryCharge: Math.max(0, Number(data.deliveryCharge) || 0),
    total: Math.max(0, Number(data.total) || 0),
    savings: Math.max(0, Number(data.savings) || 0),
    areaLabel: data.areaLabel ? String(data.areaLabel) : '',
  };
}
