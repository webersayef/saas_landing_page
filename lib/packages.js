// Phase 42 — subscription packages (page limit + monthly counted-order
// limit), owner-editable from Super Admin. Pure module: defaults,
// validation/cleaning, effective-plan resolution (incl. grandfathering
// existing users), usage counting. Storage lives in lib/settings.js
// (settings.packages / paymentNumbers / planPayments) and on the user
// record (modules.subscription snapshot + modules.countedOrders) —
// no new SQL columns, so this works before any migration.

export const DEFAULT_FEATURES = [
  'ফেক অর্ডার সমাধান',
  'ফ্রি সাবডোমেইন + নিজের ডোমেইন',
  'Facebook Pixel + CAPI, GTM, TikTok',
  'কুরিয়ার ইন্টিগ্রেশন (Steadfast, Pathao, RedX)',
  'ইনকমপ্লিট অর্ডার রিকভারি',
  'বাংলা সাপোর্ট',
];

const pkg = (id, pages, orderLimit, price, name) => ({
  id, pages, orderLimit, price, name, features: [...DEFAULT_FEATURES],
});

// orderLimit: null = unlimited orders. pages: 1/2/3 tabs.
export const DEFAULT_PACKAGES = [
  pkg('p1-500', 1, 500, 299, '১টা পেজ · ৫০০ অর্ডার'),
  pkg('p1-700', 1, 700, 399, '১টা পেজ · ৭০০ অর্ডার'),
  pkg('p1-1000', 1, 1000, 499, '১টা পেজ · ১,০০০ অর্ডার'),
  pkg('p1-unlimited', 1, null, 999, '১টা পেজ · আনলিমিটেড অর্ডার'),
  pkg('p2-1000', 2, 1000, 499, '২টা পেজ · ১,০০০ অর্ডার'),
  pkg('p2-1500', 2, 1500, 649, '২টা পেজ · ১,৫০০ অর্ডার'),
  pkg('p2-2000', 2, 2000, 799, '২টা পেজ · ২,০০০ অর্ডার'),
  pkg('p2-unlimited', 2, null, 1499, '২টা পেজ · আনলিমিটেড অর্ডার'),
  pkg('p3-1500', 3, 1500, 749, '৩টা পেজ · ১,৫০০ অর্ডার'),
  pkg('p3-2000', 3, 2000, 899, '৩টা পেজ · ২,০০০ অর্ডার'),
  pkg('p3-3000', 3, 3000, 1199, '৩টা পেজ · ৩,০০০ অর্ডার'),
  pkg('p3-unlimited', 3, null, 1999, '৩টা পেজ · আনলিমিটেড অর্ডার'),
];

export const DEFAULT_PAYMENT_NUMBERS = {
  bKash: '01741783703',
  Nagad: '01741783703',
  Rocket: '01741783703',
};
export const PAYMENT_METHODS = ['bKash', 'Nagad', 'Rocket'];
export const METHOD_BN = { bKash: 'বিকাশ', Nagad: 'নগদ', Rocket: 'রকেট' };

const posInt = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const cleanFeatures = (f) => (Array.isArray(f)
  ? f.map((x) => String(x || '').trim().slice(0, 120)).filter(Boolean).slice(0, 12)
  : []);

// Clean a stored/submitted package list. Returns null when unusable
// (caller falls back to defaults / rejects the save). Exactly the
// 1/2/3-page tabs, 1–6 boxes per tab, unique ids.
export function cleanPackages(input) {
  if (!Array.isArray(input) || !input.length || input.length > 18) return null;
  const seen = new Set();
  const out = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') return null;
    const id = String(raw.id || '').trim().slice(0, 60);
    const pages = posInt(raw.pages);
    const price = posInt(raw.price);
    const unlimited = raw.orderLimit === null || raw.orderLimit === ''
      || raw.orderLimit === 'unlimited';
    const orderLimit = unlimited ? null : posInt(raw.orderLimit);
    if (!id || seen.has(id) || ![1, 2, 3].includes(pages) || !price) return null;
    if (!unlimited && !orderLimit) return null;
    seen.add(id);
    const features = cleanFeatures(raw.features);
    out.push({
      id, pages, orderLimit, price,
      name: String(raw.name || '').trim().slice(0, 120)
        || `${pages}টা পেজ · ${unlimited ? 'আনলিমিটেড' : orderLimit} অর্ডার`,
      features: features.length ? features : [...DEFAULT_FEATURES],
      popular: !!raw.popular,
    });
  }
  for (const p of [1, 2, 3]) {
    const n = out.filter((x) => x.pages === p).length;
    if (n < 1 || n > 6) return null;
  }
  return out.sort((a, b) => a.pages - b.pages
    || (a.orderLimit ?? Infinity) - (b.orderLimit ?? Infinity));
}

// TEMP TEST PRICE (owner, 2026-12-30): first package (p1-500) = ৳20
// so owner can do a real small payment test. Applies everywhere the
// package shows/charges (homepage, dashboard, payment popup).
// REVERT after test: set TEMP_TEST_PACKAGE_PRICE = null (price returns
// to the Super Admin / default ৳299). Note: a package bought at ৳20
// keeps ৳20 in its subscription snapshot until changed.
export const TEMP_TEST_PACKAGE_ID = 'p1-500';
export const TEMP_TEST_PACKAGE_PRICE = 20;
export function effectivePackages(stored) {
  const list = cleanPackages(stored) || DEFAULT_PACKAGES.map((p, i) => ({
    ...p, features: [...p.features], popular: i % 4 === 1,
  }));
  if (!TEMP_TEST_PACKAGE_PRICE) return list;
  return list.map((p) => (p.id === TEMP_TEST_PACKAGE_ID
    ? { ...p, price: TEMP_TEST_PACKAGE_PRICE, tempTestPrice: true } : p));
}

export function cleanPaymentNumbers(input) {
  const out = { ...DEFAULT_PAYMENT_NUMBERS };
  if (input && typeof input === 'object') {
    for (const m of PAYMENT_METHODS) {
      if (input[m] !== undefined) {
        out[m] = String(input[m] || '').replace(/[^\d+]/g, '').slice(0, 20);
      }
    }
  }
  return out;
}

export const findPackage = (packages, id) =>
  (packages || []).find((p) => p.id === id) || null;

// Snapshot stored on the user at activation — later price edits in
// Super Admin never silently change an active subscriber's limits.
export function packageSnapshot(p, source = 'manual') {
  return {
    packageId: p.id, name: p.name, pages: p.pages,
    orderLimit: p.orderLimit, price: p.price, source,
    activatedAt: new Date().toISOString(),
  };
}

function cleanSnapshot(s) {
  if (!s || typeof s !== 'object') return null;
  const pages = posInt(s.pages);
  const price = posInt(s.price);
  if (!pages || !price) return null;
  return {
    packageId: String(s.packageId || ''),
    name: String(s.name || 'প্যাকেজ'),
    pages,
    orderLimit: s.orderLimit === null ? null : posInt(s.orderLimit),
    price,
    source: String(s.source || 'manual'),
    activatedAt: s.activatedAt || null,
  };
}

// Effective plan for a user:
//  1. explicit subscription snapshot (paid + approved), else
//  2. grandfathered: existing users WITH pages keep working on the
//     smallest package covering their page count (>3 pages keeps a
//     custom grandfather plan — pages never close under them), else
//  3. null (Phase 49: NO free trial — must buy a package before
//     creating a page; paidThrough alone grants nothing).
// Grandfathering is ONLY for accounts that existed before packages
// launched (Phase 42, 2026-12-22). New/trial accounts must stay on
// starter limits even after creating their first page — otherwise
// the plan auto-grows with page count and limits never bite.
export const GRANDFATHER_CUTOFF = '2026-12-22T00:00:00+06:00';

// TEMP TEST OVERRIDE (owner, 2026-12-25): first package backend
// order limit = 5 so owner can test warning/block with a few orders.
// Homepage/pricing display unchanged (still shows 500).
// REVERT: set TEMP_FIRST_PACKAGE_ORDER_LIMIT = null.
export const TEMP_FIRST_PACKAGE_ORDER_LIMIT = 5;
const applyTempOverride = (plan) => (plan
  && TEMP_FIRST_PACKAGE_ORDER_LIMIT
  && plan.packageId === 'p1-500'
  ? { ...plan, orderLimit: TEMP_FIRST_PACKAGE_ORDER_LIMIT, tempTestLimit: true }
  : plan);

export function effectivePlan(user, packages, pageCount, now = new Date()) {
  const explicit = cleanSnapshot(user?.modules?.subscription);
  if (explicit) return applyTempOverride({ ...explicit, grandfathered: false, trial: false });
  const list = effectivePackages(packages);
  const count = Math.max(0, Math.floor(Number(pageCount) || 0));
  const created = new Date(user?.createdAt || 0).getTime();
  const isLegacy = created > 0 && created < new Date(GRANDFATHER_CUTOFF).getTime();
  if (count > 0 && isLegacy) {
    const cover = list.filter((p) => p.pages >= count)
      .sort((a, b) => a.pages - b.pages || a.price - b.price)[0];
    if (cover) return applyTempOverride({ ...packageSnapshot(cover, 'grandfathered'), grandfathered: true, trial: false });
    return {
      packageId: 'grandfathered', name: 'আগের প্যাকেজ (গ্র্যান্ডফাদার)',
      pages: count, orderLimit: null, price: 1500,
      source: 'grandfathered', activatedAt: null,
      grandfathered: true, trial: false,
    };
  }
  return null;
}

/* ---------------- counted-order usage ---------------- */

// Owner rule: an order counts ONCE, the first time it reaches
// Shipped / Delivered / Completed OR is sent to a courier. The flag
// (modules.countedOrders[orderId] = ISO time) is irreversible —
// cancelling afterwards never reduces usage.
export const ORDER_GRACE = 50;
export const COUNTING_STATUSES = ['shipped', 'delivered', 'completed'];
export const statusCounts = (status) => COUNTING_STATUSES.includes(String(status || ''));

// Start of the current calendar month in Asia/Dhaka, as a timestamp.
export function dhakaMonthStart(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year').value;
  const m = parts.find((p) => p.type === 'month').value;
  // Dhaka is UTC+6 year-round: month start = 18:00 UTC on the last
  // day of the previous month.
  return Date.UTC(Number(y), Number(m) - 1, 1) - 6 * 3600000;
}

export function orderCountedAt(order, countedMap) {
  const flagged = countedMap?.[order?.id];
  if (flagged) return new Date(flagged).getTime();
  // Legacy orders (before Phase 42) already shipped/completed or sent
  // to a courier count from their creation time.
  if (statusCounts(order?.status) || order?.courierStatus === 'sent') {
    return new Date(order.createdAt || 0).getTime();
  }
  return null;
}

export function orderUsage(user, orders, plan, now = new Date()) {
  const countedMap = user?.modules?.countedOrders || {};
  const since = dhakaMonthStart(now);
  let used = 0;
  for (const o of orders || []) {
    const at = orderCountedAt(o, countedMap);
    if (at != null && Number.isFinite(at) && at >= since) used += 1;
  }
  const limit = plan ? plan.orderLimit : null;
  const percent = limit ? Math.min(999, Math.round((used / limit) * 100)) : 0;
  // Phase 44 owner rule: +50 grace orders beyond the limit; red
  // warning from (limit-50) through (limit+50); beyond that new
  // orders are blocked with an upgrade notice — page stays up.
  // Grace scales with limit (500 -> 50, temp test 5 -> 1) so the
  // warning/block can be exercised at small limits too.
  const grace = limit ? Math.min(ORDER_GRACE, Math.max(1, Math.round(limit * 0.1))) : 0;
  const hardLimit = limit ? limit + grace : null;
  return {
    used, limit, percent, grace, hardLimit,
    warning: !!limit && used >= Math.max(0, limit - grace) && used < hardLimit,
    over: !!limit && used >= limit && used < hardLimit,
    blocked: !!limit && used >= hardLimit,
    unlimited: !!plan && limit === null,
  };
}

export function pageLimitState(plan, pageCount) {
  const count = Math.max(0, Math.floor(Number(pageCount) || 0));
  if (!plan) return { allowed: false, count, limit: 0, reason: 'no-plan' };
  return {
    allowed: count < plan.pages, count, limit: plan.pages,
    reason: count < plan.pages ? 'ok' : 'page-limit',
  };
}
