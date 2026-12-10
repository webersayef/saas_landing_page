// Incomplete Orders (Phase 6B — ported from nextjs-landing-demo's
// lib/modules.js incomplete config + IncompleteTable WhatsApp link,
// adapted to multi-tenancy).
//
// PURE module (no next/*, no store imports) so the capture endpoint,
// the dashboard and unit tests all share one implementation.
//
// Per-tenant config lives on the user record: user.modules.incomplete
// with the demo's ioc_* semantics:
//   module_incomplete_orders → enabled          (gate)
//   ioc_capture_delay_seconds → captureDelaySeconds
//   ioc_whatsapp_template     → whatsappTemplate (raw; empty = default)
//   ioc_business_whatsapp     → businessWhatsapp (reference label only)
//   ioc_telegram_bot_token    → telegramBotToken (SECRET — masked in
//                               API responses by lib/auth-server.js)
//   ioc_telegram_chat_id      → telegramChatId
//   ioc_telegram_alert_new_lead → telegramAlertNewLead
//   ioc_retention_days        → retentionDays
//
// DIFFERENCE FROM THE DEMO (same call as Phase 6A protection): the
// demo's master switch defaults OFF (single-store owner opts in);
// here the module ships ON by default for every tenant — SaaS sellers
// are non-technical and abandoned-checkout recovery is the point of
// the feature. A tenant can switch it off in
// Dashboard → সেটিংস → ইনকমপ্লিট অর্ডার.
//
// Lead statuses: 'pending' (captured, actionable) → 'converted'
// (a real order landed) or 'discarded' (tenant threw it away).
// Converted and discarded leads are TERMINAL for capture: a still-open
// checkout session never refreshes or resurrects them (the demo's
// "a 'converted' row is never touched again" rule).

import { normalizeBdPhone } from './order-protection.js';

export const LEAD_STATUSES = ['pending', 'converted', 'discarded'];

export const INCOMPLETE_DEFAULTS = {
  enabled: true,
  captureDelaySeconds: 30,
  whatsappTemplate: '',
  businessWhatsapp: '',
  telegramBotToken: '',
  telegramChatId: '',
  telegramAlertNewLead: false,
  retentionDays: 30,
};

// Built-in default WhatsApp recovery template — ported VERBATIM from
// the demo (which ported it from the IOC plugin). Used whenever the
// tenant has not typed a template (or cleared the field), so a wa.me
// recovery link NEVER opens with an empty message.
export const DEFAULT_WHATSAPP_TEMPLATE =
  'হ্যালো {name} ভাই/আপু 👋\n\nআপনি আমাদের সাইটে *{product}* অর্ডার করতে গিয়েছিলেন কিন্তু অর্ডারটি সম্পন্ন হয়নি। \n\nআপনি কি এখন অর্ডার করতে চান? আমি কি কোনোভাবে সাহায্য করতে পারি? 😊 \n\nধন্যবাদ \n{site}';

// The template that actually goes into wa.me links: the saved text
// when non-empty, the built-in default otherwise.
export function effectiveWhatsappTemplate(settings) {
  const saved = String((settings || {}).whatsappTemplate || '');
  return saved.trim() ? saved : DEFAULT_WHATSAPP_TEMPLATE;
}

// Effective incomplete-orders config for a tenant (stored values over
// defaults). Never throws on malformed stored data.
export function getIncompleteSettings(user) {
  const raw =
    user && user.modules && typeof user.modules === 'object' &&
    user.modules.incomplete && typeof user.modules.incomplete === 'object'
      ? user.modules.incomplete
      : {};
  const bool = (v, d) => (v === undefined || v === null ? d : !!v);
  const posInt = (v, d, min, max) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, Math.trunc(n))) : d;
  };
  return {
    enabled: bool(raw.enabled, INCOMPLETE_DEFAULTS.enabled),
    captureDelaySeconds: posInt(raw.captureDelaySeconds, INCOMPLETE_DEFAULTS.captureDelaySeconds, 5, 300),
    whatsappTemplate: String(raw.whatsappTemplate || ''),
    businessWhatsapp: String(raw.businessWhatsapp || ''),
    telegramBotToken: String(raw.telegramBotToken || ''),
    telegramChatId: String(raw.telegramChatId || ''),
    telegramAlertNewLead: bool(raw.telegramAlertNewLead, INCOMPLETE_DEFAULTS.telegramAlertNewLead),
    retentionDays: posInt(raw.retentionDays, INCOMPLETE_DEFAULTS.retentionDays, 1, 365),
  };
}

// Local 01… phone → international 8801… digits for wa.me (the demo's
// normalizePhone in IncompleteTable). Returns '' when unusable.
export function whatsappDigits(phone) {
  const p = normalizeBdPhone(phone);
  if (!p) return '';
  return p.startsWith('0') ? `880${p.slice(1)}` : p.replace(/\D/g, '');
}

// Build the WhatsApp recovery link for a lead (demo's waHref):
// template placeholders {name} {product} {site} {phone} {total}
// replaced, message URI-encoded, link opens the CUSTOMER's number.
// Returns '' when the phone can't form a wa.me number.
export function buildWhatsappLink(lead, { template, site } = {}) {
  const digits = whatsappDigits(lead && lead.phone);
  if (!digits) return '';
  const items = Array.isArray(lead.items) ? lead.items : [];
  const first = (items[0] && items[0].name) || '';
  const msg = effectiveWhatsappTemplate({ whatsappTemplate: template })
    .replaceAll('{name}', lead.customerName || '')
    .replaceAll('{product}', first)
    .replaceAll('{site}', site || '')
    .replaceAll('{phone}', lead.phone || '')
    .replaceAll('{total}', String(lead.subtotal ?? ''));
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}
