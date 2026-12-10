// Site settings semantics (Phase 5) — server-only module over the raw
// settings record in lib/store.js. Holds: the pricing override the
// Super Admin edits, support contacts, the dashboard announcement and
// the registration open/close switch.
//
// Pricing rule: the stored config wins; lib/plans.js defaults are the
// fallback. Price changes apply to NEW billing computations and price
// displays only — charges already issued (ledger entries) never change.
import { getSiteSettings, updateSiteSettings } from './store.js';
import { mergePricing, validatePricing } from './plans.js';

// Full effective settings with defaults applied.
export async function getSettings() {
  const stored = (await getSiteSettings()) || {};
  return {
    pricing: mergePricing(stored.pricing),
    pricingUpdatedAt: stored.pricingUpdatedAt || null,
    supportPhone: stored.supportPhone || '',
    supportWhatsApp: stored.supportWhatsApp || '',
    announcement: stored.announcement || '',
    registrationOpen: stored.registrationOpen !== false,
    updatedAt: stored.updatedAt || null,
  };
}

// The pricing every consumer (billing, homepage, dashboard) must use.
export async function getEffectivePricing() {
  return (await getSettings()).pricing;
}

// Validate + persist a new pricing config from the Super Admin form.
// Accepts the flat shape {p1,p2,p3,p4,unlimited} or the canonical one.
export async function savePricing(input) {
  const v = validatePricing(input);
  if (!v.ok) return v;
  await updateSiteSettings({
    pricing: v.pricing,
    pricingUpdatedAt: new Date().toISOString(),
  });
  return { ok: true, pricing: v.pricing };
}

// Persist support contacts / announcement / registration switch.
// Only the keys present in `input` are touched.
export async function saveSiteSettings(input = {}) {
  const patch = {};
  if (input.supportPhone !== undefined) patch.supportPhone = String(input.supportPhone || '').trim().slice(0, 40);
  if (input.supportWhatsApp !== undefined) patch.supportWhatsApp = String(input.supportWhatsApp || '').trim().slice(0, 40);
  if (input.announcement !== undefined) patch.announcement = String(input.announcement || '').trim().slice(0, 300);
  if (input.registrationOpen !== undefined) patch.registrationOpen = !!input.registrationOpen;
  if (Object.keys(patch).length) await updateSiteSettings(patch);
  return { ok: true };
}

export async function isRegistrationOpen() {
  return (await getSettings()).registrationOpen;
}
