// Central pricing config — DEFAULT prices live here; the live prices
// can be overridden from the Super Admin panel (Phase 5): the stored
// config in the data store wins, these values are the fallback when
// nothing is stored (see lib/settings.js → getEffectivePricing()).
// Server consumers (billing, homepage, dashboard) read the EFFECTIVE
// pricing; priceForPageCount() below stays as the default-only helper.

export const PLANS = {
  currency: 'BDT',
  cycleDays: 30,
  graceDays: 5,
  dueSoonDays: 3,
  // Fixed price per page-count, revised 2026-12-06 by the owner
  // (supersedes the old 299/399/649 + 250-per-extra-page model):
  // 1 page ৳299, 2 pages ৳500, 3 pages ৳750, 4 pages ৳1000,
  // ৳1500 = unlimited pages. Never metered by the customer's ad spend.
  tiers: { 1: 299, 2: 500, 3: 750, 4: 1000 },
  unlimitedPrice: 1500,
};

// Canonical pricing shape: { tiers: {1,2,3,4}, unlimitedPrice }.
export const DEFAULT_PRICING = {
  tiers: { ...PLANS.tiers },
  unlimitedPrice: PLANS.unlimitedPrice,
};

// Price for n pages under an arbitrary pricing config.
export function priceWithPricing(pricing, n) {
  const p = pricing || DEFAULT_PRICING;
  const count = Math.max(0, Math.floor(Number(n) || 0));
  if (count === 0) return 0;
  if (p.tiers && p.tiers[count] != null) return p.tiers[count];
  return p.unlimitedPrice;
}

// Default-config price (unchanged legacy API — existing imports/tests).
export function priceForPageCount(n) {
  return priceWithPricing(DEFAULT_PRICING, n);
}

const isPositiveInt = (v) => {
  const num = Number(v);
  return Number.isFinite(num) && Number.isInteger(num) && num > 0;
};

// Pull the five pack prices out of either the canonical shape
// ({tiers:{1..4}, unlimitedPrice}) or the flat Super-Admin form shape
// ({p1,p2,p3,p4,unlimited}). Returns raw (unvalidated) values.
function extractPrices(input) {
  if (!input || typeof input !== 'object') return null;
  const t = input.tiers && typeof input.tiers === 'object' ? input.tiers : {};
  return {
    1: t[1] ?? t['1'] ?? input.p1,
    2: t[2] ?? t['2'] ?? input.p2,
    3: t[3] ?? t['3'] ?? input.p3,
    4: t[4] ?? t['4'] ?? input.p4,
    unlimited: input.unlimitedPrice ?? input.unlimited,
  };
}

// Validate a pricing input → { ok:true, pricing } | { ok:false, error }.
// Every pack price must be a positive integer (BDT has no paisa here).
export function validatePricing(input) {
  const raw = extractPrices(input);
  if (!raw) return { ok: false, error: 'প্রাইসিংয়ের তথ্য ঠিক নেই।' };
  const keys = [1, 2, 3, 4, 'unlimited'];
  for (const k of keys) {
    if (!isPositiveInt(raw[k])) {
      return { ok: false, error: 'সব প্যাকের দাম ধনাত্মক পূর্ণ সংখ্যা (০-এর বেশি) হতে হবে।' };
    }
  }
  return {
    ok: true,
    pricing: {
      tiers: { 1: Number(raw[1]), 2: Number(raw[2]), 3: Number(raw[3]), 4: Number(raw[4]) },
      unlimitedPrice: Number(raw.unlimited),
    },
  };
}

// Effective pricing from a stored config: each stored price wins when
// it is a valid positive integer, otherwise the default fills the gap —
// so a partial/corrupt stored config can never break billing.
export function mergePricing(stored) {
  const raw = extractPrices(stored);
  if (!raw) return { tiers: { ...DEFAULT_PRICING.tiers }, unlimitedPrice: DEFAULT_PRICING.unlimitedPrice };
  const pick = (v, fallback) => (isPositiveInt(v) ? Number(v) : fallback);
  return {
    tiers: {
      1: pick(raw[1], DEFAULT_PRICING.tiers[1]),
      2: pick(raw[2], DEFAULT_PRICING.tiers[2]),
      3: pick(raw[3], DEFAULT_PRICING.tiers[3]),
      4: pick(raw[4], DEFAULT_PRICING.tiers[4]),
    },
    unlimitedPrice: pick(raw.unlimited, DEFAULT_PRICING.unlimitedPrice),
  };
}
