// Central pricing config — the ONLY place subscription prices live.
// Edit here and the whole SaaS (billing, dashboard, wallet) follows.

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

export function priceForPageCount(n) {
  const count = Math.max(0, Math.floor(Number(n) || 0));
  if (count === 0) return 0;
  if (PLANS.tiers[count] != null) return PLANS.tiers[count];
  return PLANS.unlimitedPrice;
}
