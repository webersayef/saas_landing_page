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
import {
  effectivePackages, cleanPackages, cleanPaymentNumbers, PAYMENT_METHODS,
} from './packages.js';
import { effectiveLegalPages, cleanLegalPages } from './legal-pages.js';

// Full effective settings with defaults applied.
export async function getSettings() {
  const stored = (await getSiteSettings()) || {};
  return {
    pricing: mergePricing(stored.pricing),
    pricingUpdatedAt: stored.pricingUpdatedAt || null,
    supportPhone: stored.supportPhone || '',
    supportWhatsApp: stored.supportWhatsApp || '01741783703',
    announcement: stored.announcement || '',
    registrationOpen: stored.registrationOpen !== false,
    // Phase 40: owner-managed demo template cards (fallback: the six).
    demoTemplates: effectiveDemoTemplates(stored.demoTemplates),
    // Phase 42: subscription packages + manual payment numbers
    // (owner-editable; defaults in lib/packages.js).
    packages: effectivePackages(stored.packages),
    paymentNumbers: cleanPaymentNumbers(stored.paymentNumbers),
    legalPages: effectiveLegalPages(stored.legalPages),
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
  if (input.legalPages !== undefined) patch.legalPages = cleanLegalPages(input.legalPages);
  if (Object.keys(patch).length) await updateSiteSettings(patch);
  return { ok: true };
}

export async function isRegistrationOpen() {
  return (await getSettings()).registrationOpen;
}

/* ---- Phase 42: packages, payment numbers, plan payments ---- */

export async function savePackages(input) {
  const cleaned = cleanPackages(input);
  if (!cleaned) {
    return { ok: false, error: 'প্যাকেজের তথ্য ঠিক নেই — ১/২/৩ পেজের প্রতিটা ট্যাবে অন্তত ১টা বক্স, দাম ও অর্ডার লিমিট ধনাত্মক সংখ্যা হতে হবে।' };
  }
  await updateSiteSettings({ packages: cleaned });
  return { ok: true, packages: cleaned };
}

export async function savePaymentNumbers(input) {
  const cleaned = cleanPaymentNumbers(input);
  if (PAYMENT_METHODS.some((m) => cleaned[m] && cleaned[m].replace(/\D/g, '').length < 11)) {
    return { ok: false, error: 'পেমেন্ট নম্বর ঠিক নেই — ১১ সংখ্যার মোবাইল নম্বর দিন (খালি রাখলে ওই মাধ্যম বন্ধ থাকবে)।' };
  }
  await updateSiteSettings({ paymentNumbers: cleaned });
  return { ok: true, paymentNumbers: cleaned };
}

// Manual package payments (bKash/Nagad/Rocket + TrxID) wait here for
// Super Admin approval — settings.planPayments, newest last, capped.
// Approving activates the plan (lib/subscription.js); the record is
// the audit trail, so processed rows are kept (pruned after 180 days).
const PLAN_PAYMENT_CAP = 500;
function prunePlanPayments(list, now = Date.now()) {
  const cutoff = now - 180 * 86400000;
  return (Array.isArray(list) ? list : [])
    .filter((x) => x && (x.status === 'pending'
      || new Date(x.createdAt || 0).getTime() >= cutoff))
    .slice(-PLAN_PAYMENT_CAP);
}

export async function listPlanPayments() {
  const stored = (await getSiteSettings()) || {};
  return prunePlanPayments(stored.planPayments).slice().reverse();
}

export async function addPlanPayment(payment) {
  const stored = (await getSiteSettings()) || {};
  const next = prunePlanPayments([...(stored.planPayments || []), payment]);
  await updateSiteSettings({ planPayments: next });
  return payment;
}

// Atomically-ish claim a pending payment for approve/reject: only a
// still-pending record transitions, so double-approve cannot
// double-activate. Returns the updated record or null.
export async function transitionPlanPayment(id, status, extra = {}) {
  const stored = (await getSiteSettings()) || {};
  const list = prunePlanPayments(stored.planPayments);
  const i = list.findIndex((x) => x.id === id && x.status === 'pending');
  if (i < 0) return null;
  list[i] = { ...list[i], ...extra, status, processedAt: new Date().toISOString() };
  await updateSiteSettings({ planPayments: list });
  return list[i];
}

// Phase 45: patch a pending plan payment (attach pp_id after PipraPay
// checkout creation). Pending-only, like transition.
export async function patchPlanPayment(id, extra = {}) {
  const stored = (await getSiteSettings()) || {};
  const list = prunePlanPayments(stored.planPayments);
  const i = list.findIndex((x) => x.id === id && x.status === 'pending');
  if (i < 0) return null;
  list[i] = { ...list[i], ...extra };
  await updateSiteSettings({ planPayments: list });
  return list[i];
}
