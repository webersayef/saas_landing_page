// Phase 29 — per-page settings (the সেটিংস screen opened from the
// page list, NOT the design editor): product selection mode,
// per-product variation on/off, and the checkout form builder.
// Stored inside the page's existing `design` jsonb as
// design.pageSettings (lib/page-design.js preserves + sanitises it),
// so no SQL is needed for the settings themselves. Pure module —
// shared by the settings UI, the storefront, the order/capture
// endpoints and the tests.
//
// Shape:
//   {
//     selectionMode: 'multiple' | 'single',
//     variationOffIds: [productId, ...],   // variation hidden for these
//     checkoutFields: [
//       { id, label, placeholder, enabled, required }, ...
//     ],
//   }
// Checkout field ids 'name' | 'phone' | 'address' are the built-ins
// (always present in the list, can be switched off but never
// deleted); any other id is an owner-added custom field whose value
// is saved with the order (order.customFields).

export const BUILTIN_FIELD_IDS = ['name', 'phone', 'address'];

export const DEFAULT_CHECKOUT_FIELDS = [
  { id: 'name', label: 'আপনার নাম', placeholder: '', enabled: true, required: true },
  { id: 'phone', label: 'মোবাইল নম্বর', placeholder: '01XXXXXXXXX', enabled: true, required: true },
  { id: 'address', label: 'সম্পূর্ণ ঠিকানা', placeholder: '', enabled: true, required: true },
];

export const DEFAULT_PAGE_SETTINGS = {
  selectionMode: 'multiple',
  variationOffIds: [],
  checkoutFields: DEFAULT_CHECKOUT_FIELDS,
};

const CUSTOM_ID = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_FIELDS = 20;
const MAX_VALUE = 500;

function cleanField(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = String(raw.id || '').trim();
  const builtin = BUILTIN_FIELD_IDS.includes(id);
  if (!builtin && !CUSTOM_ID.test(id)) return null;
  const fallback = DEFAULT_CHECKOUT_FIELDS.find((f) => f.id === id);
  const label = String(raw.label || '').trim().slice(0, 80) || fallback?.label || '';
  if (!label) return null; // a custom field without a title is meaningless
  return {
    id,
    label,
    placeholder: String(raw.placeholder || '').trim().slice(0, 120),
    enabled: raw.enabled !== false,
    required: raw.required === true,
  };
}

// Sanitise any stored/submitted settings into the complete shape.
// Unknown/junk input → defaults, so existing pages (no pageSettings
// at all) keep the exact নাম/ফোন/ঠিকানা checkout they always had.
export function cleanPageSettings(input) {
  const s = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const seen = new Set();
  const fields = [];
  for (const raw of Array.isArray(s.checkoutFields) ? s.checkoutFields : []) {
    const f = cleanField(raw);
    if (!f || seen.has(f.id)) continue;
    seen.add(f.id);
    fields.push(f);
    if (fields.length >= MAX_FIELDS) break;
  }
  // Built-ins always exist in the list (switched off is fine,
  // missing is not — the builder must be able to switch them back).
  for (const d of DEFAULT_CHECKOUT_FIELDS) {
    if (!seen.has(d.id)) fields.push({ ...d });
  }
  return {
    selectionMode: s.selectionMode === 'single' ? 'single' : 'multiple',
    variationOffIds: [...new Set(
      (Array.isArray(s.variationOffIds) ? s.variationOffIds : [])
        .map((x) => String(x || '')).filter(Boolean),
    )].slice(0, 50),
    checkoutFields: fields,
  };
}

// Effective settings for a page record (older pages have none).
export function getPageSettings(page) {
  return cleanPageSettings(page?.design?.pageSettings);
}

// Strip variations from products the owner switched variation off
// for — used by the storefront render AND both pricing endpoints,
// so a variation-off product never demands a variant choice.
export function applyProductOptions(products, settings) {
  const off = new Set(settings?.variationOffIds || []);
  if (!off.size) return products || [];
  return (products || []).map((p) => (p && off.has(String(p.id))
    ? { ...p, variants: [] }
    : p));
}

// Single-selection pages: more than one distinct product in the
// cart is a violation (the form uses radios, this is the server
// backstop). Returns a Bangla error or null.
export function selectionViolation(settings, rawLines) {
  if (settings?.selectionMode !== 'single') return null;
  const ids = new Set(
    (Array.isArray(rawLines) ? rawLines : [])
      .map((l) => String(l?.productId || '')).filter(Boolean),
  );
  return ids.size > 1 ? 'শুধু একটি প্রোডাক্ট বাছুন।' : null;
}

// Validate a checkout submission against the page's field config.
// `values` = { customerName, phone, address, customFields: {id: v} }
// (the order form's payload). Only enabled fields are read; a
// required enabled field left empty is a Bangla error naming the
// owner's own label. Custom values come back as a labelled snapshot
// [{ id, label, value }] — the label is taken from the config,
// never from the client. Disabled built-ins come back empty.
export function validateCheckoutSubmission(settings, values) {
  const fields = settings?.checkoutFields || DEFAULT_CHECKOUT_FIELDS;
  const v = values && typeof values === 'object' ? values : {};
  const custom = v.customFields && typeof v.customFields === 'object'
    ? v.customFields : {};
  const builtinValue = {
    name: String(v.customerName || '').trim().slice(0, MAX_VALUE),
    phone: String(v.phone || '').trim().slice(0, 32),
    address: String(v.address || '').trim().slice(0, MAX_VALUE),
  };
  const out = { customerName: '', phone: '', address: '', customFields: [] };
  for (const f of fields) {
    if (!f.enabled) continue;
    const value = BUILTIN_FIELD_IDS.includes(f.id)
      ? builtinValue[f.id]
      : String(custom[f.id] ?? '').trim().slice(0, MAX_VALUE);
    if (f.required && !value) {
      return { ok: false, error: `“${f.label}” দিন।` };
    }
    if (f.id === 'name') out.customerName = value;
    else if (f.id === 'phone') out.phone = value;
    else if (f.id === 'address') out.address = value;
    else if (value) out.customFields.push({ id: f.id, label: f.label, value });
  }
  return { ok: true, ...out };
}
