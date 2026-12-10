// Order Protection / Fake Order Blocker (Phase 6A — ported from
// nextjs-landing-demo's lib/modules.js protection config + the gate in
// its app/api/order/route.js, adapted to multi-tenancy).
//
// PURE module (no next/*, no store imports) so the checkout client,
// the dashboard and unit tests all share one implementation.
//
// Per-tenant config lives on the user record: user.modules.protection
// with the demo's op_* semantics. DIFFERENCE FROM THE DEMO: the demo's
// master switch defaults OFF (single-store owner opts in); here the
// SaaS ships protection ON by default for every tenant (sub-toggles
// also default ON, cooldown 3h — same as the demo's sub-defaults),
// because tenant sellers are non-technical and fake orders are the
// #1 pain this feature exists for. A tenant can switch any part off
// in Dashboard → সেটিংস → অর্ডার প্রোটেকশন.
//
// EVERY check is scoped to ONE tenant: the cooldown lookup is done by
// the caller via store.findRecentOrderByPhoneForUser(userId, …) — a
// phone that ordered from another shop NEVER blocks this shop.

export function isValidBdPhone(phone) {
  return /^01[3-9]\d{8}$/.test(String(phone || '').trim());
}

// Forgiving normalisation BEFORE validation/storage: strips spaces,
// dashes and parentheses and folds +880 / 880 prefixes back to the
// local 01… form, so the same customer always lands on the same
// stored phone (cooldown + duplicate detection stay consistent).
export function normalizeBdPhone(raw) {
  let p = String(raw || '').replace(/[\s\-()]+/g, '');
  if (p.startsWith('+880')) p = `0${p.slice(4)}`;
  else if (p.startsWith('880') && p.length === 13) p = `0${p.slice(3)}`;
  return p;
}

export const DEFAULT_POPUP_MESSAGE =
  '⚠️ আপনার একটি অর্ডার ইতিমধ্যে প্রসেসে আছে। নতুন অর্ডার করতে অনুগ্রহ করে নিচের নম্বরে যোগাযোগ করুন।';

export const PROTECTION_DEFAULTS = {
  enabled: true,
  numberValidation: true,
  cooldownEnabled: true,
  cooldownHours: 3,
  blockedIps: '',
  blockedPhones: '',
  popupMessage: '',
  supportPhone: '',
};

// Effective protection config for a tenant (stored values over
// defaults). Never throws on malformed stored data.
export function getProtectionSettings(user) {
  const raw =
    user && user.modules && typeof user.modules === 'object' &&
    user.modules.protection && typeof user.modules.protection === 'object'
      ? user.modules.protection
      : {};
  const bool = (v, d) => (v === undefined || v === null ? d : !!v);
  const hours = Number(raw.cooldownHours);
  return {
    enabled: bool(raw.enabled, PROTECTION_DEFAULTS.enabled),
    numberValidation: bool(raw.numberValidation, PROTECTION_DEFAULTS.numberValidation),
    cooldownEnabled: bool(raw.cooldownEnabled, PROTECTION_DEFAULTS.cooldownEnabled),
    cooldownHours:
      Number.isFinite(hours) && hours > 0 ? Math.min(72, Math.trunc(hours)) : PROTECTION_DEFAULTS.cooldownHours,
    blockedIps: String(raw.blockedIps || ''),
    blockedPhones: String(raw.blockedPhones || ''),
    popupMessage: String(raw.popupMessage || ''),
    supportPhone: String(raw.supportPhone || ''),
  };
}

function parseList(raw) {
  return String(raw || '').split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
}

// The checkout gate decision. `hasRecentOrder` must come from a
// PER-TENANT lookup (same phone, same shop owner, inside the cooldown
// window). Returns null when the order may proceed, otherwise a
// verdict { status, errorCode?, error, supportPhone? } mirroring the
// demo's response payloads (the checkout client renders COOLDOWN /
// BLOCKED_IP as a popup with Call/WhatsApp buttons).
export function evaluateProtection({ protection, phone, ip, hasRecentOrder }) {
  if (!protection || protection.enabled === false) return null;
  const popupMessage = String(protection.popupMessage || '').trim() || DEFAULT_POPUP_MESSAGE;
  const supportPhone = String(protection.supportPhone || '');

  if (ip && protection.blockedIps) {
    if (parseList(protection.blockedIps).includes(String(ip).trim())) {
      return { status: 403, errorCode: 'BLOCKED_IP', error: popupMessage, supportPhone };
    }
  }
  if (protection.numberValidation && !isValidBdPhone(phone)) {
    return { status: 400, error: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01 দিয়ে শুরু)।' };
  }
  if (protection.cooldownEnabled && hasRecentOrder) {
    return { status: 429, errorCode: 'COOLDOWN', error: popupMessage, supportPhone };
  }
  return null;
}

// Fraud / duplicate warning set for the dashboard orders list (the
// demo's "Verify" chip): a phone is flagged when it is on the
// tenant's own blocked-phones list (warning only — NOT a checkout
// gate, same as the demo) OR the same phone placed ≥2 orders at THIS
// shop in the last 24 hours. Returns a Set of normalised phones.
export function fraudWarnPhones(orders, blockedPhonesRaw = '', now = Date.now()) {
  const warn = new Set();
  const blocked = new Set(parseList(blockedPhonesRaw).map(normalizeBdPhone).filter(Boolean));
  const since = now - 24 * 3600 * 1000;
  const counts = new Map();
  for (const o of orders || []) {
    const p = normalizeBdPhone(o && o.phone ? o.phone : '');
    if (!p) continue;
    if (blocked.has(p)) warn.add(p);
    const t = new Date(o.createdAt).getTime();
    if (Number.isFinite(t) && t >= since) counts.set(p, (counts.get(p) || 0) + 1);
  }
  for (const [p, c] of counts) if (c >= 2) warn.add(p);
  return warn;
}
