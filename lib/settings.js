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
import { effectiveDemoTemplates, cleanDemoTemplates } from './demo-templates.js';
import { pruneDemoOrders, cleanDemoOrder } from './demo-orders.js';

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
    // Phase 40: owner-managed demo template cards (fallback: the six).
    demoTemplates: effectiveDemoTemplates(stored.demoTemplates),
    updatedAt: stored.updatedAt || null,
  };
}

// Phase 40: persist the owner's demo template list (Super Admin).
export async function saveDemoTemplates(input) {
  const cleaned = cleanDemoTemplates(input);
  if (!cleaned) return { ok: false, error: 'অন্তত একটি বৈধ টেমপ্লেট থাকতে হবে।' };
  await updateSiteSettings({ demoTemplates: cleaned });
  return { ok: true, demoTemplates: cleaned };
}

/* ---- Phase 40: demo orders (preview checkout) ----
   Stored in settings.demoOrders only — never saas_orders. Pruned
   (24h) on every read/write; the daily cron prunes too. */
export async function listDemoOrders() {
  const stored = (await getSiteSettings()) || {};
  const pruned = pruneDemoOrders(stored.demoOrders);
  if (Array.isArray(stored.demoOrders) && pruned.length !== stored.demoOrders.length) {
    await updateSiteSettings({ demoOrders: pruned }).catch(() => {});
  }
  return pruned.slice().reverse();
}

export async function addDemoOrder(order) {
  const stored = (await getSiteSettings()) || {};
  const next = pruneDemoOrders([...(stored.demoOrders || []), cleanDemoOrder(order)]);
  await updateSiteSettings({ demoOrders: next });
  return cleanDemoOrder(order);
}

export async function pruneDemoOrdersNow() {
  const stored = (await getSiteSettings()) || {};
  const pruned = pruneDemoOrders(stored.demoOrders);
  if (Array.isArray(stored.demoOrders) && pruned.length !== stored.demoOrders.length) {
    await updateSiteSettings({ demoOrders: pruned });
  }
  return pruned.length;
}

export async function clearDemoOrders() {
  await updateSiteSettings({ demoOrders: [] });
  return { ok: true };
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
