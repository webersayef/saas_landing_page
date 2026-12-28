// Product semantics (Phase 9) — PURE module (no next/*, no store),
// shared by the dashboard form, the public order/capture endpoints
// and the tests. Ported from the demo's lib/catalog.js shaping +
// app/api/admin/products validation + app/api/order variant
// resolution, adapted to the SaaS product record:
//
//   { id, userId, name, subtitle, description, category, brand,
//     category/brand — Phase 52, plain text for the future
//     e-commerce catalogue; landing pages ignore them
//     price          — the OFFER/sale price (what the customer pays)
//     regularPrice   — the struck-through regular price (0 = none)
//     imageUrl       — mirror of images[0] (legacy field, kept in sync)
//     images: []     — gallery; images[0] is the main image
//     variants: [{ name, options: [{ label, price_delta, sku }] }]
//     stock          — null = untracked/unlimited, else integer ≥ 0
//     status         — 'active' | 'hidden'
//     sort }
//
// Money is integer taka everywhere (the demo's cleanMoney rule).
//
// Phase 53: slug — the product's English link name (/product/<slug>
// in the future catalogue). ASCII only, so a Bangla title can never
// become a huge punycode link; auto-derived from the title's Latin
// words when left blank, customisable, unique per shop (tenant).
// subtitle/description are rich text (sanitised HTML, lib/rich-text).
import { cleanRichText } from './rich-text.js';

const MAX_IMAGES = 12;
const MAX_GROUPS = 5;
const MAX_OPTIONS = 12;
const MAX_DELTA = 1000000;
const MAX_MONEY = 10000000;

function cleanText(value, max) {
  const s = String(value ?? '').trim();
  return s.length <= max ? s : null;
}

export const MAX_SLUG = 80;

// English slug from any text: Latin words/numbers only, hyphenated.
// A Bangla-only title yields '' — never a giant encoded link; the
// seller then types an English slug by hand (or the server falls
// back to 'product').
export function productSlugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG)
    .replace(/-+$/g, '');
}

export function isValidProductSlug(slug) {
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(String(slug || ''))
    && String(slug).length <= MAX_SLUG;
}

// First free slug for this shop: base, base-2, base-3… `products`
// is the owner's list; excludeId ignores the product being edited.
export function uniqueProductSlug(products, base, excludeId = null) {
  const root = productSlugify(base) || 'product';
  const taken = new Set(
    (Array.isArray(products) ? products : [])
      .filter((p) => p && p.id !== excludeId)
      .map((p) => String(p.slug || '')),
  );
  if (!taken.has(root)) return root;
  for (let i = 2; i < 1000; i++) {
    const cand = `${root.slice(0, MAX_SLUG - String(i).length - 1)}-${i}`;
    if (!taken.has(cand)) return cand;
  }
  return `${root}-${Date.now()}`.slice(0, MAX_SLUG);
}

export function productSlugTaken(products, slug, excludeId = null) {
  return (Array.isArray(products) ? products : [])
    .some((p) => p && p.id !== excludeId && String(p.slug || '') === slug);
}

// Gallery: array of image URLs (≤ 12). Returns null on bad shape.
export function cleanImages(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return null;
  const out = [];
  for (const item of value) {
    const s = cleanText(item, 2000);
    if (s === null) return null;
    if (s) out.push(s);
  }
  return out.length <= MAX_IMAGES ? out : null;
}

// Variant groups — [{ name, options: [{ label, price_delta, sku }] }]
// (the demo's cleanVariants caps: 5 groups, 12 options each, integer
// deltas). Returns null on bad shape.
export function cleanVariants(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return null;
  if (value.length > MAX_GROUPS) return null;
  const groups = [];
  for (const g of value) {
    if (!g || typeof g !== 'object') return null;
    const name = cleanText(g.name, 40);
    if (!name) return null;
    if (!Array.isArray(g.options) || g.options.length === 0 || g.options.length > MAX_OPTIONS) {
      return null;
    }
    const options = [];
    for (const o of g.options) {
      if (!o || typeof o !== 'object') return null;
      const label = cleanText(o.label, 40);
      if (!label) return null;
      const delta = Number(o.price_delta);
      if (!Number.isInteger(delta) || delta < -MAX_DELTA || delta > MAX_DELTA) return null;
      const sku = cleanText(o.sku ?? '', 60);
      if (sku === null) return null;
      options.push({ label, price_delta: delta, sku });
    }
    groups.push({ name, options });
  }
  return groups;
}

// Stock — blank/null = untracked (null), else an integer ≥ 0.
export function cleanStock(value) {
  if (value === undefined || value === null || value === '') return { ok: true, value: null };
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100000000) return { ok: false };
  return { ok: true, value: n };
}

function cleanMoney(value, allowZero) {
  const n = Number(value);
  if (!Number.isInteger(n) || n > MAX_MONEY) return null;
  if (allowZero ? n < 0 : n < 0) return null;
  return n;
}

// Validate + normalise a product create/update payload (the demo's
// cleanFields, SaaS field names). Returns { ok, product } where
// product carries ONLY the product fields, or { ok:false, error }
// with a Bangla message. `partial: true` (PATCH) validates only the
// keys present; create requires name + price.
export function cleanProductInput(body, { partial = false } = {}) {
  const b = body && typeof body === 'object' ? body : {};
  const out = {};
  const has = (k) => b[k] !== undefined;

  if (!partial || has('name')) {
    const name = cleanText(b.name, 200);
    if (!name) return { ok: false, error: 'প্রোডাক্টের নাম দিন (সর্বোচ্চ ২০০ অক্ষর)।' };
    out.name = name;
  }
  // Phase 53: slug. Blank = auto (route derives from the title /
  // keeps the existing one on PATCH); typed = normalised English.
  // Bangla or symbols alone normalise to '' and are rejected with a
  // clear message instead of silently storing a broken link.
  if (has('slug')) {
    const raw = String(b.slug ?? '').trim();
    const slug = productSlugify(raw);
    if (raw && !slug) {
      return { ok: false, error: 'প্রোডাক্টের লিংক (slug) ইংরেজিতে দিন — যেমন: honey-nut' };
    }
    if (slug && !isValidProductSlug(slug)) {
      return { ok: false, error: 'প্রোডাক্টের লিংক (slug) সঠিক নয় — ইংরেজি অক্ষর, সংখ্যা আর হাইফেন (-) ব্যবহার করুন।' };
    }
    out.slug = slug;
  } else if (!partial) out.slug = '';
  // Phase 53: descriptions are rich text — sanitised HTML stored,
  // bigger caps for markup. Legacy plain text passes through.
  if (has('subtitle')) {
    const v = cleanRichText(b.subtitle, 4000);
    if (v === null) return { ok: false, error: 'সংক্ষিপ্ত বিবরণ বেশি লম্বা।' };
    out.subtitle = v;
  } else if (!partial) out.subtitle = '';
  if (has('description')) {
    const v = cleanRichText(b.description, 30000);
    if (v === null) return { ok: false, error: 'বিস্তারিত বিবরণ বেশি লম্বা।' };
    out.description = v;
  } else if (!partial) out.description = '';
  // Phase 52: category + brand (future e-commerce catalogue).
  for (const [key, label] of [['category', 'ক্যাটাগরি'], ['brand', 'ব্র্যান্ড']]) {
    if (has(key)) {
      const v = cleanText(b[key], 100);
      if (v === null) return { ok: false, error: `${label} বেশি লম্বা।` };
      out[key] = v;
    } else if (!partial) out[key] = '';
  }

  if (!partial || has('price')) {
    const price = cleanMoney(b.price, true);
    if (price === null) return { ok: false, error: 'সঠিক অফার দাম দিন (পূর্ণ সংখ্যা)।' };
    out.price = price;
  }
  if (has('regularPrice')) {
    const rp = cleanMoney(b.regularPrice, true);
    if (rp === null) return { ok: false, error: 'সঠিক রেগুলার দাম দিন (পূর্ণ সংখ্যা)।' };
    out.regularPrice = rp;
  } else if (!partial) out.regularPrice = 0;

  // Gallery: explicit images[] wins; a lone imageUrl (legacy form)
  // becomes the single-image gallery. imageUrl is re-derived as
  // images[0] so the two never disagree.
  if (has('images') || has('imageUrl')) {
    let images = cleanImages(b.images);
    if (images === null) {
      return { ok: false, error: `গ্যালারিতে সর্বোচ্চ ${MAX_IMAGES}টি ছবি রাখা যাবে।` };
    }
    if (!images.length && b.imageUrl) {
      const single = cleanText(b.imageUrl, 2000);
      if (single === null) return { ok: false, error: 'ছবির লিংক বেশি লম্বা।' };
      if (single) images = [single];
    }
    out.images = images;
    out.imageUrl = images[0] || '';
  } else if (!partial) {
    out.images = [];
    out.imageUrl = '';
  }

  if (has('variants')) {
    const variants = cleanVariants(b.variants);
    if (variants === null) return { ok: false, error: 'ভ্যারিয়েশনের তথ্য সঠিক নয়।' };
    out.variants = variants;
  } else if (!partial) out.variants = [];

  if (has('stock')) {
    const stock = cleanStock(b.stock);
    if (!stock.ok) return { ok: false, error: 'স্টক সঠিক সংখ্যা হতে হবে (০ বা তার বেশি)।' };
    out.stock = stock.value;
  } else if (!partial) out.stock = null;

  if (has('status') || has('active')) {
    // The demo's `active` boolean and the SaaS `status` string are
    // the same switch; status wins when both are sent.
    if (has('status')) out.status = b.status === 'hidden' ? 'hidden' : 'active';
    else out.status = b.active === false ? 'hidden' : 'active';
  } else if (!partial) out.status = 'active';

  if (has('sort')) {
    const n = Number(b.sort);
    out.sort = Number.isInteger(n) ? n : 0;
  } else if (!partial) out.sort = 0;

  return { ok: true, product: out };
}

/* ---------------- shaping (demo catalog.js) ---------------- */

// The product's gallery: stored images[], else the legacy single
// imageUrl as a one-item gallery.
export function parseImages(product) {
  if (Array.isArray(product?.images)) {
    const list = product.images.map((u) => String(u || '')).filter(Boolean);
    if (list.length) return list;
  }
  return product?.imageUrl ? [String(product.imageUrl)] : [];
}

// Defensive variant parse for rendering/pricing (drops malformed
// groups/options instead of breaking) — the demo's parseVariants.
export function parseVariants(product) {
  const raw = product?.variants;
  if (!Array.isArray(raw)) return [];
  const groups = [];
  for (const g of raw) {
    if (!g || typeof g !== 'object') continue;
    const name = String(g.name || '').trim();
    if (!name) continue;
    const options = (Array.isArray(g.options) ? g.options : [])
      .filter((o) => o && typeof o === 'object' && String(o.label || '').trim())
      .map((o) => ({
        label: String(o.label).trim(),
        price_delta: Number.isFinite(Number(o.price_delta)) ? Math.trunc(Number(o.price_delta)) : 0,
        sku: String(o.sku || ''),
      }));
    if (options.length) groups.push({ name, options });
  }
  return groups;
}

// The shape the storefront is allowed to see (no tenant internals).
export function publicProduct(p) {
  if (!p) return null;
  const images = parseImages(p);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug || '',
    subtitle: p.subtitle || '',
    description: p.description || '',
    category: p.category || '',
    brand: p.brand || '',
    price: Number(p.price) || 0,
    regularPrice: Number(p.regularPrice) || 0,
    image: images[0] || '',
    images,
    variants: parseVariants(p),
    stock: p.stock === undefined ? null : p.stock,
    status: p.status || 'active',
  };
}

// Discount % of the offer price against the regular price (the
// demo shows it on the product card) — 0 when there is no real
// discount.
export function discountPercent(product) {
  const price = Number(product?.price) || 0;
  const regular = Number(product?.regularPrice) || 0;
  if (regular <= price || price < 0) return 0;
  return Math.round((1 - price / regular) * 100);
}

/* ---------------- pricing (demo /api/order semantics) ------------ */

// Resolve one order line's price from the DB product — the client's
// prices are NEVER read. `selection` = { [groupName]: optionLabel }.
// Every variant group of the product must have a valid chosen
// option (the demo's rule). Returns { ok, unitPrice, variantText }
// or { ok:false, error } (Bangla, customer-facing).
export function resolveVariant(product, selection) {
  const groups = parseVariants(product);
  let unitPrice = Number(product?.price) || 0;
  const parts = [];
  if (groups.length) {
    const chosen = selection && typeof selection === 'object' ? selection : {};
    for (const group of groups) {
      const option = group.options.find((o) => o.label === chosen[group.name]);
      if (!option) {
        return { ok: false, error: `"${product?.name || 'প্রোডাক্ট'}"-এর জন্য ${group.name} বেছে নিন।` };
      }
      unitPrice += option.price_delta;
      parts.push(`${group.name}: ${option.label}`);
    }
  }
  if (unitPrice < 0) unitPrice = 0;
  return { ok: true, unitPrice, variantText: parts.join(' · ') };
}

// Full server-side line pricing for the order + capture endpoints:
// pick the product out of the page's orderable set, resolve its
// variant, multiply by quantity. `products` = the page's resolved
// products (see resolvePageProducts). A missing productId defaults
// to the first product (legacy single-product forms send none).
export function priceOrderLine(products, { productId, variants, quantity } = {}) {
  const list = Array.isArray(products) ? products : [];
  if (!list.length) return { ok: false, error: 'এই পেজে কোনো প্রোডাক্ট নেই।' };
  const product = productId
    ? list.find((p) => p.id === String(productId))
    : list[0];
  if (!product) return { ok: false, error: 'প্রোডাক্ট সিলেকশন সঠিক নয়।' };
  const qtyRaw = Math.trunc(Number(quantity));
  const qty = Number.isFinite(qtyRaw) ? Math.min(99, Math.max(1, qtyRaw)) : 1;
  const v = resolveVariant(product, variants);
  if (!v.ok) return v;
  return {
    ok: true,
    product,
    quantity: qty,
    unitPrice: v.unitPrice,
    variantText: v.variantText,
    subtotal: v.unitPrice * qty,
    item: {
      productId: product.id,
      name: product.name,
      price: v.unitPrice,
      quantity: qty,
      ...(v.variantText ? { variant: v.variantText } : {}),
    },
  };
}

/* ---------------- page → products resolution ------------------- */

// Which products a page sells, in display order. THE migration
// rule (Phase 9):
//   • page.productIds non-empty → ATTACHED mode (the demo's
//     page_products model): the owner's products in attach order.
//     Ids that no longer resolve (deleted product) are skipped;
//     if NONE resolve, fall through to the legacy link below.
//   • otherwise → LEGACY mode: page.productId's single product.
// `products` must be the page OWNER's product list (tenant scope is
// the caller's job). Hidden products are included here — the
// storefront filters them via orderableProducts(); the editor
// needs to see them to manage the attach list.
export function resolvePageProducts(page, products) {
  const list = Array.isArray(products) ? products : [];
  const byId = new Map(list.map((p) => [p.id, p]));
  const ids = Array.isArray(page?.productIds) ? page.productIds : [];
  if (ids.length) {
    const attached = ids.map((id) => byId.get(id)).filter(Boolean);
    if (attached.length) return { attached: true, products: attached };
  }
  const legacy = page?.productId ? byId.get(page.productId) : null;
  return { attached: false, products: legacy ? [legacy] : [] };
}

// The storefront/order view of a resolution: only 'active'
// products can be displayed or ordered (a product the owner hid
// drops off the page until it is re-activated).
export function orderableProducts(page, products) {
  return resolvePageProducts(page, products).products
    .filter((p) => (p.status || 'active') === 'active');
}
