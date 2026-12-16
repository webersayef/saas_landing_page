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

// Phase 32 — checkout redesign (CO Landing Pages plugin model):
// per-product badge/default qty/variation display, one-click theme
// colour, editable labels (BN/EN presets) and thank-you text. All
// inside design.pageSettings jsonb — no SQL.
export const CHECKOUT_THEME_PRESETS = [
  { id: 'violet', name: 'বেগুনি', color: '#7c3aed' },
  { id: 'green', name: 'সবুজ', color: '#16a34a' },
  { id: 'blue', name: 'নীল', color: '#2563eb' },
  { id: 'rose', name: 'গোলাপি', color: '#e11d48' },
  { id: 'orange', name: 'কমলা', color: '#ea580c' },
  { id: 'teal', name: 'টিল', color: '#0d9488' },
  { id: 'dark', name: 'কালো', color: '#111827' },
  { id: 'gold', name: 'সোনালি', color: '#b45309' },
];

export const DEFAULT_CHECKOUT_LABELS = {
  productsTitle: 'পণ্য বেছে নিন',
  infoTitle: 'আপনার তথ্য',
  deliveryTitle: 'ডেলিভারি এলাকা',
  summaryTitle: 'অর্ডার সারাংশ',
  subtotal: 'সাবটোটাল',
  delivery: 'ডেলিভারি চার্জ',
  savings: 'মোট সাশ্রয়',
  total: 'সর্বমোট',
  codTitle: 'ক্যাশ অন ডেলিভারি',
  codText: 'পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন।',
  orderButton: '',
  privacy: 'আপনার তথ্য সম্পূর্ণ নিরাপদ থাকবে।',
};

export const CHECKOUT_LABEL_PRESETS = {
  bn: { ...DEFAULT_CHECKOUT_LABELS },
  en: {
    productsTitle: 'Choose your product',
    infoTitle: 'Your information',
    deliveryTitle: 'Delivery area',
    summaryTitle: 'Order summary',
    subtotal: 'Subtotal',
    delivery: 'Delivery charge',
    savings: 'You save',
    total: 'Total',
    codTitle: 'Cash on Delivery',
    codText: 'Pay when you receive your product.',
    orderButton: 'Confirm Order',
    privacy: 'Your information is completely safe.',
  },
};

// Phase 37 — checkout header band inside the checkout box (owner
// screenshot: dark theme band, white bold title, small COD line).
// On by default in every checkout; toggle + both texts editable in
// Settings → চেকআউট → স্টাইল and in the editor's checkout panel.
export const DEFAULT_CHECKOUT_HEADER = {
  enabled: true,
  title: 'অর্ডার করতে নিচের ফর্মটি পূরণ করুন',
  subtitle: 'ক্যাশ অন ডেলিভারি — পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন',
};

export const DEFAULT_THANK_YOU = {
  title: 'ধন্যবাদ',
  message: 'আপনার অর্ডারটি গ্রহণ করা হয়েছে।',
  // Phase 35: owner asked this line to stay OFF unless the seller
  // explicitly enables it in the Thank You settings sub-tab.
  contactLineEnabled: false,
  contactLine: 'ইনশাআল্লাহ, খুব শীঘ্রই আমরা আপনার সাথে যোগাযোগ করবো।',
  customHtml: '',
};

// Phase 32 defaults are migrated to the Phase 35 screenshot copy;
// genuinely customised title/message text is preserved.
const LEGACY_THANK_YOU = {
  title: 'ধন্যবাদ! আপনার অর্ডারটি সফলভাবে গৃহীত হয়েছে।',
  message: 'আমাদের টিম শীঘ্রই কল করে অর্ডারটি নিশ্চিত করবে।',
};

const HEX = /^#[0-9a-fA-F]{6}$/;
export function cleanHexColor(v, fallback = '') {
  const s = String(v || '').trim();
  return HEX.test(s) ? s.toLowerCase() : fallback;
}

function cleanProductMeta(input) {
  const out = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const [id, raw] of Object.entries(input).slice(0, 50)) {
    if (!raw || typeof raw !== 'object') continue;
    const qty = Math.trunc(Number(raw.defaultQty));
    out[String(id).slice(0, 80)] = {
      badge: String(raw.badge || '').trim().slice(0, 40),
      badgeColor: cleanHexColor(raw.badgeColor, '#e11d48'),
      defaultQty: Number.isFinite(qty) ? Math.min(10, Math.max(1, qty)) : 1,
      variationStyle: ['swatch', 'pill'].includes(raw.variationStyle)
        ? raw.variationStyle : 'auto',
    };
  }
  return out;
}

export function productMetaFor(settings, productId) {
  return settings?.productMeta?.[String(productId)] || {
    badge: '', badgeColor: '#e11d48', defaultQty: 1, variationStyle: 'auto',
  };
}

// Colour-name → swatch value (plugin recognises Bangla colour
// names too). Unknown label → null (renders as a pill).
const COLOR_WORDS = {
  'কালো': '#111827', black: '#111827', 'সাদা': '#ffffff', white: '#ffffff',
  'লাল': '#dc2626', red: '#dc2626', 'নীল': '#2563eb', blue: '#2563eb',
  'সবুজ': '#16a34a', green: '#16a34a', 'হলুদ': '#eab308', yellow: '#eab308',
  'গোলাপি': '#ec4899', pink: '#ec4899', 'বেগুনি': '#7c3aed', purple: '#7c3aed',
  violet: '#7c3aed', 'কমলা': '#f97316', orange: '#f97316',
  'ধূসর': '#6b7280', gray: '#6b7280', grey: '#6b7280',
  'বাদামি': '#92400e', brown: '#92400e', 'সোনালি': '#d4a017', gold: '#d4a017',
  'রুপালি': '#c0c0c0', silver: '#c0c0c0', 'মেরুন': '#7f1d1d', maroon: '#7f1d1d',
  'আকাশি': '#38bdf8', sky: '#38bdf8', navy: '#1e3a8a', 'নেভি': '#1e3a8a',
};
export function colorValueForLabel(label) {
  const s = String(label || '').trim().toLowerCase();
  if (HEX.test(s)) return s;
  const entries = Object.entries(COLOR_WORDS)
    .sort((a, b) => b[0].length - a[0].length);
  for (const [word, hex] of entries) if (s.startsWith(word)) return hex;
  for (const [word, hex] of entries) if (s.includes(word)) return hex;
  return null;
}

// 'swatch' when owner forced it, or auto + colour group/labels.
export function variationDisplay(group, style = 'auto') {
  if (style === 'pill') return 'pill';
  const labels = (group?.options || []).map((o) => o.label);
  const colourish = /রঙ|কালার|color|colour/i.test(group?.name || '')
    || labels.every((l) => colorValueForLabel(l));
  if (style === 'swatch') return colourish ? 'swatch' : 'pill';
  return colourish ? 'swatch' : 'pill';
}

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
  const labelsIn = s.labels && typeof s.labels === 'object' ? s.labels : {};
  const labels = {};
  for (const [k, dflt] of Object.entries(DEFAULT_CHECKOUT_LABELS)) {
    labels[k] = String(labelsIn[k] ?? dflt).trim().slice(0, 120);
    if (!labels[k] && k !== 'orderButton') labels[k] = dflt;
  }
  const styleIn = s.checkoutStyle && typeof s.checkoutStyle === 'object'
    ? s.checkoutStyle : {};
  const tyIn = s.thankYou && typeof s.thankYou === 'object' ? s.thankYou : {};
  const headIn = s.checkoutHeader && typeof s.checkoutHeader === 'object'
    ? s.checkoutHeader : {};
  return {
    checkoutHeader: {
      enabled: headIn.enabled !== false,
      title: String(headIn.title || '').trim().slice(0, 160)
        || DEFAULT_CHECKOUT_HEADER.title,
      subtitle: String(headIn.subtitle ?? DEFAULT_CHECKOUT_HEADER.subtitle)
        .trim().slice(0, 200),
    },
    productMeta: cleanProductMeta(s.productMeta),
    checkoutStyle: {
      themeColor: cleanHexColor(styleIn.themeColor, '#7c3aed'),
      stickyMobile: styleIn.stickyMobile !== false,
    },
    labels,
    thankYou: {
      title: (() => {
        const title = String(tyIn.title || '').trim().slice(0, 160);
        return !title || title === LEGACY_THANK_YOU.title
          ? DEFAULT_THANK_YOU.title : title;
      })(),
      message: (() => {
        const message = String(tyIn.message || '').trim().slice(0, 300);
        return !message || message === LEGACY_THANK_YOU.message
          ? DEFAULT_THANK_YOU.message : message;
      })(),
      contactLineEnabled: tyIn.contactLineEnabled === true,
      contactLine: String(tyIn.contactLine || '').trim().slice(0, 300)
        || DEFAULT_THANK_YOU.contactLine,
      // Rendered only through the existing sandboxed code-box iframe;
      // cap it well below the code-box limit so page settings stay light.
      customHtml: String(tyIn.customHtml || '').slice(0, 50000),
    },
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
