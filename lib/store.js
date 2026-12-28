// Data layer — ASYNC API (Phase 2). Two backends behind one interface:
//
//   • Supabase mode — when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are
//     set: PostgREST REST via plain fetch (no SDK, no new dependencies).
//     Tables in supabase-saas-setup.sql mirror the JS shapes 1:1.
//   • JSON mode — otherwise: local JSON file store (data/store.json, or
//     /tmp on Vercel) so local dev and tests run with ZERO accounts.
//
// TENANT ISOLATION RULE (unchanged): every tenant-scoped getter/mutator
// takes userId and filters by it. There is intentionally no unscoped
// page/product/order getter for tenant use (super-admin functions are
// named listAll*).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { normalizeStatus } from './order-status.js';

/* ================= backend selection ================= */

export function supabaseEnabled() {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

async function sb(table, { method = 'GET', query = '', body = undefined, prefer = '' } = {}) {
  const base = String(process.env.SUPABASE_URL).replace(/\/+$/, '');
  const headers = {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  };
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${base}/rest/v1/${table}${query}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Supabase ${method} ${table} failed (${res.status}): ${text.slice(0, 300)}`);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  return data;
}
const sbList = async (table, query = '') => (await sb(table, { query })) || [];
const sbOne = async (table, query) => {
  const rows = await sbList(table, query);
  return rows[0] || null;
};
const sbInsert = async (table, row) => {
  const rows = await sb(table, { method: 'POST', body: row, prefer: 'return=representation' });
  return rows?.[0] || null;
};
const sbPatch = async (table, query, patch) => {
  const rows = await sb(table, { method: 'PATCH', query, body: patch, prefer: 'return=representation' });
  return rows?.[0] || null;
};
const eq = (col, val) => `${col}=eq.${encodeURIComponent(val)}`;

/* ================= row mapping (camelCase JS ↔ snake_case) ================= */

const ts = (v) => (v == null ? null : new Date(v).toISOString());

function userFromRow(r) {
  if (!r) return null;
  return {
    id: r.id, name: r.name, email: r.email,
    passwordHash: r.password_hash, shopName: r.shop_name,
    walletBalance: r.wallet_balance, paidThrough: ts(r.paid_through),
    suspended: r.suspended, pixelId: r.pixel_id,
    // Phase 6A: courier JSON gained the Pathao store/default-location
    // fields; defaults are merged UNDER the stored object so rows (and
    // JSON records) predating them read with empty strings.
    courier: {
      steadfastApiKey: '', steadfastSecret: '', pathaoClientId: '', pathaoSecret: '',
      pathaoStoreId: '', pathaoDefaultCityId: '', pathaoDefaultZoneId: '',
      pathaoDefaultAreaId: '', note: '', enabledProviders: {},
      ...(r.courier || {}),
    },
    // Phase 6A: per-tenant module settings (order protection now,
    // incomplete-orders in 6B). Semantics/defaults live in
    // lib/order-protection.js — the store just carries the JSON.
    modules: r.modules && typeof r.modules === 'object' ? r.modules : {},
    billingWarnFor: ts(r.billing_warn_for), billingFailFor: ts(r.billing_fail_for),
    // Auth upgrade fields. Rows predating the columns read as verified +
    // active (backward compat for seed/demo and pre-existing users).
    emailVerified: r.email_verified !== false,
    status: r.status || 'active',
    verifyCodeHash: r.verify_code_hash || null,
    verifyCodeExpiresAt: ts(r.verify_code_expires_at),
    verifyAttempts: r.verify_attempts || 0,
    verifySentAt: ts(r.verify_sent_at),
    failedLogins: r.failed_logins || 0,
    lockUntil: ts(r.lock_until),
    createdAt: ts(r.created_at),
  };
}
function userToRow(u) {
  const row = {};
  if (u.name !== undefined) row.name = u.name;
  if (u.email !== undefined) row.email = u.email;
  if (u.passwordHash !== undefined) row.password_hash = u.passwordHash;
  if (u.shopName !== undefined) row.shop_name = u.shopName;
  if (u.walletBalance !== undefined) row.wallet_balance = u.walletBalance;
  if (u.paidThrough !== undefined) row.paid_through = u.paidThrough;
  if (u.suspended !== undefined) row.suspended = u.suspended;
  if (u.pixelId !== undefined) row.pixel_id = u.pixelId;
  if (u.courier !== undefined) row.courier = u.courier;
  if (u.modules !== undefined) row.modules = u.modules;
  if (u.billingWarnFor !== undefined) row.billing_warn_for = u.billingWarnFor;
  if (u.billingFailFor !== undefined) row.billing_fail_for = u.billingFailFor;
  if (u.emailVerified !== undefined) row.email_verified = u.emailVerified;
  if (u.status !== undefined) row.status = u.status;
  if (u.verifyCodeHash !== undefined) row.verify_code_hash = u.verifyCodeHash;
  if (u.verifyCodeExpiresAt !== undefined) row.verify_code_expires_at = u.verifyCodeExpiresAt;
  if (u.verifyAttempts !== undefined) row.verify_attempts = u.verifyAttempts;
  if (u.verifySentAt !== undefined) row.verify_sent_at = u.verifySentAt;
  if (u.failedLogins !== undefined) row.failed_logins = u.failedLogins;
  if (u.lockUntil !== undefined) row.lock_until = u.lockUntil;
  return row;
}
const pageFromRow = (r) => (r ? {
  id: r.id, userId: r.user_id, title: r.title, slug: r.slug,
  templateId: r.template_id, productId: r.product_id,
  // Phase 9: attached product ids, in attach order (the demo's
  // page_products model, stored as a jsonb array on the page —
  // the SaaS store's JSON-column pattern, like sections). Empty
  // array = legacy mode: page.productId's single product sells.
  productIds: Array.isArray(r.product_ids) ? r.product_ids.filter((x) => typeof x === 'string') : [],
  sections: r.sections || [], createdAt: ts(r.created_at),
  // Phase 7: connected custom domain (lib/custom-domain.js) or null.
  // { hostname, status: 'pending'|'active', addedAt, lastCheckedAt }
  customDomain: r.custom_domain || null,
  // Phase 10: per-page checkout delivery settings (lib/checkout.js)
  // or null = platform defaults. { inside, outside, freeDelivery:
  // { enabled, type, threshold, productIds } }
  delivery: r.delivery || null,
  // Phase 17: per-page font/button design (lib/page-design.js)
  // or null = Hind Siliguri + classic button + shine defaults.
  design: r.design || null,
} : null);
function pageToRow(p) {
  const row = {};
  if (p.title !== undefined) row.title = p.title;
  if (p.slug !== undefined) row.slug = p.slug;
  if (p.templateId !== undefined) row.template_id = p.templateId;
  if (p.productId !== undefined) row.product_id = p.productId;
  if (p.productIds !== undefined) row.product_ids = p.productIds;
  if (p.sections !== undefined) row.sections = p.sections;
  if (p.customDomain !== undefined) row.custom_domain = p.customDomain;
  if (p.delivery !== undefined) row.delivery = p.delivery;
  if (p.design !== undefined) row.design = p.design;
  return row;
}
// Phase 9: the full product record (semantics in lib/products.js).
// Rows predating the Phase 9 columns read with sane defaults:
// images falls back to the legacy single image_url, status to
// 'active', stock to null (untracked) — old products keep selling.
// Phase 56: slug/category/brand columns may not exist yet in the
// live DB (SQL pending). Until they do, those three values ride
// inside the existing variants jsonb as one reserved entry, so a
// product save NEVER breaks live. Reads strip the entry back out;
// once the columns exist they win and the entry is dropped on the
// next normal save.
const PRODUCT_META_KEY = '__fb_meta';
const productMetaOf = (variants) => {
  if (!Array.isArray(variants)) return {};
  const hit = variants.find((v) => v && typeof v === 'object' && v[PRODUCT_META_KEY]);
  return hit && typeof hit[PRODUCT_META_KEY] === 'object' ? hit[PRODUCT_META_KEY] : {};
};
const stripProductMeta = (variants) => (Array.isArray(variants)
  ? variants.filter((v) => !(v && typeof v === 'object' && v[PRODUCT_META_KEY]))
  : []);
const withProductMeta = (variants, meta) => {
  const clean = stripProductMeta(variants);
  const m = {
    slug: String(meta?.slug || ''), category: String(meta?.category || ''),
    brand: String(meta?.brand || ''),
  };
  return (m.slug || m.category || m.brand)
    ? [...clean, { [PRODUCT_META_KEY]: m }] : clean;
};
// PostgREST/Postgres missing-column errors for the three new
// columns only — anything else must still surface as a real error.
function isMissingProductMetaColumn(err) {
  const msg = String(err?.message || err || '');
  return /(slug|category|brand)/.test(msg)
    && /(PGRST204|42703|Could not find|does not exist|schema cache)/i.test(msg);
}
const productFromRow = (r) => {
  if (!r) return null;
  const images = Array.isArray(r.images)
    ? r.images.map((u) => String(u || '')).filter(Boolean)
    : [];
  if (!images.length && r.image_url) images.push(String(r.image_url));
  const meta = productMetaOf(r.variants);
  return {
    id: r.id, userId: r.user_id, name: r.name, slug: r.slug || meta.slug || '',
    subtitle: r.subtitle || '', description: r.description || '',
    category: r.category || meta.category || '', brand: r.brand || meta.brand || '',
    price: r.price, regularPrice: r.regular_price || 0,
    imageUrl: images[0] || '', images,
    variants: stripProductMeta(r.variants),
    stock: r.stock === undefined ? null : r.stock,
    status: r.status || 'active',
    sort: r.sort || 0,
    createdAt: ts(r.created_at),
  };
};
function productToRow(p) {
  const row = {};
  if (p.name !== undefined) row.name = p.name;
  if (p.slug !== undefined) row.slug = p.slug;
  if (p.subtitle !== undefined) row.subtitle = p.subtitle;
  if (p.description !== undefined) row.description = p.description;
  if (p.category !== undefined) row.category = p.category;
  if (p.brand !== undefined) row.brand = p.brand;
  if (p.price !== undefined) row.price = p.price;
  if (p.regularPrice !== undefined) row.regular_price = p.regularPrice;
  if (p.imageUrl !== undefined) row.image_url = p.imageUrl;
  if (p.images !== undefined) row.images = p.images;
  if (p.variants !== undefined) row.variants = p.variants;
  if (p.stock !== undefined) row.stock = p.stock;
  if (p.status !== undefined) row.status = p.status;
  if (p.sort !== undefined) row.sort = p.sort;
  return row;
}
// Phase 9: one uploaded file in a tenant's media library. The
// bytes live in Supabase Storage / the local uploads dir
// (lib/media.js); the record is what the picker lists, always
// tenant-scoped even though the storage bucket is public.
const mediaFromRow = (r) => (r ? {
  id: r.id, userId: r.user_id, name: r.name || '', url: r.url,
  path: r.storage_path || '', size: r.size || 0,
  contentType: r.content_type || '', createdAt: ts(r.created_at),
} : null);
function mediaToRow(m) {
  const row = {};
  if (m.name !== undefined) row.name = m.name;
  if (m.url !== undefined) row.url = m.url;
  if (m.path !== undefined) row.storage_path = m.path;
  if (m.size !== undefined) row.size = m.size;
  if (m.contentType !== undefined) row.content_type = m.contentType;
  return row;
}
const orderFromRow = (r) => (r ? {
  id: r.id, userId: r.user_id, pageId: r.page_id, productId: r.product_id,
  customerName: r.customer_name, phone: r.phone, address: r.address,
  quantity: r.quantity, total: r.total,
  // Phase 6A: status reads through the canonical model (legacy
  // 'confirmed' → 'processing'); items/subtotal/delivery/ip power the
  // invoice + CSV; courier_* is the courier-send write-back.
  status: normalizeStatus(r.status), createdAt: ts(r.created_at),
  items: Array.isArray(r.items) ? r.items : null,
  // Phase 29: custom checkout field values [{id, label, value}].
  customFields: Array.isArray(r.custom_fields) ? r.custom_fields : [],
  subtotal: r.subtotal ?? null,
  deliveryCharge: r.delivery_charge ?? 0,
  ip: r.ip || null,
  courierProvider: r.courier_provider || null,
  courierConsignmentId: r.courier_consignment_id || null,
  courierStatus: r.courier_status || null,
  courierError: r.courier_error || null,
  // Phase 22: Meta identifiers captured at order time + the
  // once-only CAPI Purchase flag (confirmed-purchase mode).
  fbp: r.fbp || null, fbc: r.fbc || null,
  userAgent: r.user_agent || null,
  purchaseSentAt: r.purchase_sent_at ? ts(r.purchase_sent_at) : null,
  purchaseError: r.purchase_error || null,
  tiktokPurchaseSentAt: r.tiktok_purchase_sent_at ? ts(r.tiktok_purchase_sent_at) : null,
  tiktokPurchaseError: r.tiktok_purchase_error || null,
} : null);
function orderToRow(o) {
  const row = {};
  if (o.customerName !== undefined) row.customer_name = o.customerName;
  if (o.phone !== undefined) row.phone = o.phone;
  if (o.address !== undefined) row.address = o.address;
  if (o.quantity !== undefined) row.quantity = o.quantity;
  if (o.total !== undefined) row.total = o.total;
  if (o.status !== undefined) row.status = o.status;
  if (o.items !== undefined) row.items = o.items;
  if (o.customFields !== undefined) row.custom_fields = o.customFields;
  if (o.subtotal !== undefined) row.subtotal = o.subtotal;
  if (o.deliveryCharge !== undefined) row.delivery_charge = o.deliveryCharge;
  if (o.ip !== undefined) row.ip = o.ip;
  if (o.courierProvider !== undefined) row.courier_provider = o.courierProvider;
  if (o.courierConsignmentId !== undefined) row.courier_consignment_id = o.courierConsignmentId;
  if (o.courierStatus !== undefined) row.courier_status = o.courierStatus;
  if (o.courierError !== undefined) row.courier_error = o.courierError;
  if (o.fbp !== undefined) row.fbp = o.fbp;
  if (o.fbc !== undefined) row.fbc = o.fbc;
  if (o.userAgent !== undefined) row.user_agent = o.userAgent;
  if (o.purchaseSentAt !== undefined) row.purchase_sent_at = o.purchaseSentAt;
  if (o.purchaseError !== undefined) row.purchase_error = o.purchaseError;
  if (o.tiktokPurchaseSentAt !== undefined) row.tiktok_purchase_sent_at = o.tiktokPurchaseSentAt;
  if (o.tiktokPurchaseError !== undefined) row.tiktok_purchase_error = o.tiktokPurchaseError;
  return row;
}
// Phase 6B: incomplete-order lead (silent checkout capture).
// status: pending | converted | discarded (semantics in
// lib/incomplete.js). session_id is unique PER TENANT.
const leadFromRow = (r) => (r ? {
  id: r.id, userId: r.user_id, pageId: r.page_id, pageSlug: r.page_slug,
  sessionId: r.session_id,
  customerName: r.customer_name, phone: r.phone, address: r.address,
  items: Array.isArray(r.items) ? r.items : [],
  subtotal: r.subtotal ?? 0,
  status: r.status || 'pending',
  convertedOrderId: r.converted_order_id || null,
  createdAt: ts(r.created_at), updatedAt: ts(r.updated_at),
} : null);
function leadToRow(l) {
  const row = {};
  if (l.pageId !== undefined) row.page_id = l.pageId;
  if (l.pageSlug !== undefined) row.page_slug = l.pageSlug;
  if (l.customerName !== undefined) row.customer_name = l.customerName;
  if (l.phone !== undefined) row.phone = l.phone;
  if (l.address !== undefined) row.address = l.address;
  if (l.items !== undefined) row.items = l.items;
  if (l.subtotal !== undefined) row.subtotal = l.subtotal;
  if (l.status !== undefined) row.status = l.status;
  if (l.convertedOrderId !== undefined) row.converted_order_id = l.convertedOrderId;
  return row;
}
const ledgerFromRow = (r) => (r ? {
  id: r.id, userId: r.user_id, type: r.type, amount: r.amount,
  balanceAfter: r.balance_after, note: r.note, refId: r.ref_id, createdAt: ts(r.created_at),
} : null);
const depositFromRow = (r) => (r ? {
  id: r.id, userId: r.user_id, method: r.method, trxId: r.trx_id,
  amount: r.amount, status: r.status, createdAt: ts(r.created_at),
} : null);
const emailFromRow = (r) => (r ? {
  id: r.id, userId: r.user_id, to: r.to_email, kind: r.kind,
  subject: r.subject, body: r.body, status: r.status, createdAt: ts(r.created_at),
} : null);
// Phase 8: named super-admin accounts + their audit trail. Admin
// records are platform staff, NOT tenants — no userId scoping.
const adminFromRow = (r) => (r ? {
  id: r.id, name: r.name, email: r.email, passwordHash: r.password_hash,
  role: r.role || 'custom',
  permissions: Array.isArray(r.permissions) ? r.permissions : [],
  status: r.status || 'active',
  failedLogins: r.failed_logins || 0, lockUntil: ts(r.lock_until),
  lastLoginAt: ts(r.last_login_at), createdAt: ts(r.created_at),
} : null);
function adminToRow(a) {
  const row = {};
  if (a.name !== undefined) row.name = a.name;
  if (a.email !== undefined) row.email = a.email;
  if (a.passwordHash !== undefined) row.password_hash = a.passwordHash;
  if (a.role !== undefined) row.role = a.role;
  if (a.permissions !== undefined) row.permissions = a.permissions;
  if (a.status !== undefined) row.status = a.status;
  if (a.failedLogins !== undefined) row.failed_logins = a.failedLogins;
  if (a.lockUntil !== undefined) row.lock_until = a.lockUntil;
  if (a.lastLoginAt !== undefined) row.last_login_at = a.lastLoginAt;
  return row;
}
const activityFromRow = (r) => (r ? {
  id: r.id, actorKind: r.actor_kind, actorId: r.actor_id || null,
  actorName: r.actor_name, action: r.action, detail: r.detail || '',
  createdAt: ts(r.created_at),
} : null);

/* ================= JSON file backend ================= */

const EMPTY = () => ({
  users: [], pages: [], products: [], orders: [], media: [],
  deposits: [], ledger: [], emailOutbox: [], incompleteLeads: [],
  settings: null, // single site-settings record (Phase 5) or null
  admins: [], // named super-admin accounts (Phase 8)
  adminActivity: [], // super-admin audit trail (Phase 8)
});

let cache = null;
let cachePath = null;

export function storePath() {
  if (process.env.SAAS_STORE_PATH) return path.resolve(process.env.SAAS_STORE_PATH);
  // Vercel/serverless: the project directory is read-only — only /tmp is
  // writable. JSON mode there is test-only (data lasts one warm instance);
  // production uses Supabase mode.
  if (process.env.VERCEL) return path.join('/tmp', 'landing-saas-store.json');
  return path.join(process.cwd(), 'data', 'store.json');
}

export function loadStore() {
  const p = storePath();
  if (cache && cachePath === p) return cache;
  let data = EMPTY();
  try {
    data = { ...EMPTY(), ...JSON.parse(fs.readFileSync(p, 'utf8')) };
  } catch { /* first run — empty store */ }
  cache = data;
  cachePath = p;
  return cache;
}

export function saveStore() {
  const write = (p) => {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = `${p}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(cache, null, 1));
    fs.renameSync(tmp, p);
  };
  try {
    write(storePath());
  } catch {
    write(path.join('/tmp', 'landing-saas-store.json'));
  }
}

// Test helper: drop the in-memory cache (next load re-reads the file).
export function resetStoreCache() { cache = null; cachePath = null; }

export const newId = () => crypto.randomUUID();
const nowISO = () => new Date().toISOString();

// JSON-mode ledger append; caller must have already applied the balance
// change to the user object (mirrors the original Phase-1 semantics).
function jAddLedger(s, user, type, amount, note, refId) {
  const entry = {
    id: newId(), userId: user.id, type, amount,
    balanceAfter: user.walletBalance, note, refId,
    createdAt: nowISO(),
  };
  s.ledger.push(entry);
  return entry;
}

/* ---------------- users ---------------- */

export async function createUser({
  name, email, passwordHash, shopName,
  emailVerified = true, status = 'active',
  verifyCodeHash = null, verifyCodeExpiresAt = null,
  verifyAttempts = 0, verifySentAt = null,
  failedLogins = 0, lockUntil = null, modules = {},
}) {
  const user = {
    id: newId(),
    name: String(name || '').trim(),
    email: String(email || '').trim().toLowerCase(),
    passwordHash,
    shopName: String(shopName || '').trim(),
    // Auth upgrade: defaults keep seed/demo and any direct createUser
    // callers verified + active; ONLY the register route passes
    // emailVerified:false / status:'pending' explicitly.
    emailVerified, status,
    verifyCodeHash, verifyCodeExpiresAt, verifyAttempts, verifySentAt,
    failedLogins, lockUntil,
    walletBalance: 0,
    // Phase 49: no free trial — paidThrough starts now; only a paid
    // package (approvePlanPayment) extends it.
    paidThrough: new Date().toISOString(),
    suspended: false,
    pixelId: '',
    courier: {
      steadfastApiKey: '', steadfastSecret: '', pathaoClientId: '', pathaoSecret: '',
      pathaoStoreId: '', pathaoDefaultCityId: '', pathaoDefaultZoneId: '',
      pathaoDefaultAreaId: '', note: '', enabledProviders: {},
    },
    modules: modules && typeof modules === 'object' ? modules : {}, // per-tenant settings; Phase 44: whatsapp at signup
    billingWarnFor: null, // paidThrough value a due-soon warning was sent for
    billingFailFor: null, // paidThrough value an insufficient-funds mail was sent for
    createdAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const row = await sbInsert('saas_users', { id: user.id, created_at: user.createdAt, ...userToRow(user) });
    return userFromRow(row) || user;
  }
  const s = loadStore();
  s.users.push(user);
  saveStore();
  return user;
}

export async function getUserByEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (supabaseEnabled()) return userFromRow(await sbOne('saas_users', `?${eq('email', e)}`));
  return loadStore().users.find((u) => u.email === e) || null;
}
export async function getUserById(id) {
  if (supabaseEnabled()) return userFromRow(await sbOne('saas_users', `?${eq('id', id)}`));
  return loadStore().users.find((u) => u.id === id) || null;
}
export async function updateUser(id, patch) {
  if (supabaseEnabled()) {
    return userFromRow(await sbPatch('saas_users', `?${eq('id', id)}`, userToRow(patch)));
  }
  const s = loadStore();
  const u = s.users.find((x) => x.id === id);
  if (!u) return null;
  Object.assign(u, patch);
  saveStore();
  return u;
}
export async function listAllUsers() {
  if (supabaseEnabled()) return (await sbList('saas_users')).map(userFromRow);
  return [...loadStore().users];
}

/* ---------------- wallet / ledger ---------------- */

export async function addLedger(userId, type, amount, note = '', refId = null) {
  if (supabaseEnabled()) {
    const user = await getUserById(userId);
    if (!user) return null;
    const row = await sbInsert('saas_ledger', {
      id: newId(), user_id: userId, type, amount,
      balance_after: user.walletBalance, note, ref_id: refId,
    });
    return ledgerFromRow(row);
  }
  const s = loadStore();
  const user = s.users.find((u) => u.id === userId);
  if (!user) return null;
  const entry = jAddLedger(s, user, type, amount, note, refId);
  saveStore();
  return entry;
}


// Phase 41 — wallet atomicity. Preferred path: ONE PostgREST RPC
// (saas_wallet_apply, see supabase-phase41-wallet.sql) that updates
// the balance AND inserts the ledger row in a single DB
// transaction with a row lock — no partial state, no lost update.
// Before that SQL is run live the RPC 404s; the fallback below is
// still safe: optimistic-concurrency conditional PATCH
// (wallet_balance = expected) with retry, and if the ledger insert
// then fails the balance is rolled back the same conditional way.
async function sbWalletRpc(userId, delta, type, note, refId) {
  const base = String(process.env.SUPABASE_URL).replace(/\/+$/, '');
  const res = await fetch(`${base}/rest/v1/rpc/saas_wallet_apply`, {
    method: 'POST',
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      p_user_id: userId, p_delta: delta, p_type: type,
      p_note: note || '', p_ref_id: refId || null,
    }),
  });
  if (res.status === 404) return { missing: true };
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.message || `wallet RPC ${res.status}`;
    if (/insufficient/i.test(msg)) return { insufficient: true };
    if (/not found/i.test(msg)) return { noUser: true };
    throw new Error(msg);
  }
  const row = Array.isArray(data) ? data[0] : data;
  return { balanceAfter: row?.balance_after ?? row?.wallet_balance ?? null };
}

async function sbWalletFallback(userId, delta, type, note, refId) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const user = await getUserById(userId);
    if (!user) return { noUser: true };
    if (delta < 0 && user.walletBalance < -delta) return { insufficient: true };
    const next = user.walletBalance + delta;
    // Conditional patch: only applies if nobody else moved the
    // balance since our read — a lost race returns no row, retry.
    const rows = await sb('saas_users', {
      method: 'PATCH',
      query: `?${eq('id', userId)}&wallet_balance=eq.${user.walletBalance}`,
      body: { wallet_balance: next },
      prefer: 'return=representation',
    });
    if (!rows || !rows.length) continue;
    try {
      await sbInsert('saas_ledger', {
        id: newId(), user_id: userId, type, amount: delta,
        balance_after: next, note, ref_id: refId,
      });
    } catch (e) {
      // Roll the balance back (conditional again) so balance and
      // ledger never disagree, then surface the failure.
      await sb('saas_users', {
        method: 'PATCH',
        query: `?${eq('id', userId)}&wallet_balance=eq.${next}`,
        body: { wallet_balance: user.walletBalance },
        prefer: 'return=representation',
      }).catch(() => {});
      throw e;
    }
    return { balanceAfter: next };
  }
  throw new Error('ওয়ালেট আপডেটে বারবার সংঘর্ষ হয়েছে — আবার চেষ্টা করুন।');
}

async function sbWalletApply(userId, delta, type, note, refId) {
  const rpc = await sbWalletRpc(userId, delta, type, note, refId);
  if (!rpc.missing) return rpc;
  return sbWalletFallback(userId, delta, type, note, refId);
}

// Credit wallet + ledger atomically (Phase 41). Returns user or null.
export async function creditWallet(userId, amount, type, note = '', refId = null) {
  if (!(amount > 0)) return null;
  if (supabaseEnabled()) {
    const user = await getUserById(userId);
    if (!user) return null;
    const updated = await updateUser(userId, { walletBalance: user.walletBalance + amount });
    await sbInsert('saas_ledger', {
      id: newId(), user_id: userId, type, amount,
      balance_after: updated.walletBalance, note, ref_id: refId,
    });
    return updated;
  }
  const s = loadStore();
  const user = s.users.find((u) => u.id === userId);
  if (!user) return null;
  user.walletBalance += amount;
  jAddLedger(s, user, type, amount, note, refId);
  saveStore();
  return user;
}

// Debit wallet + ledger atomically (Phase 41); false when insufficient.
export async function debitWallet(userId, amount, type, note = '', refId = null) {
  if (!(amount > 0)) return false;
  if (supabaseEnabled()) {
    const r = await sbWalletApply(userId, -amount, type, note, refId);
    return !(r.noUser || r.insufficient);
  }
  const s = loadStore();
  const user = s.users.find((u) => u.id === userId);
  if (!user || user.walletBalance < amount) return false;
  user.walletBalance -= amount;
  jAddLedger(s, user, type, -amount, note, refId);
  saveStore();
  return true;
}

export async function listLedgerByUser(userId) {
  if (supabaseEnabled()) {
    return (await sbList('saas_ledger', `?${eq('user_id', userId)}`)).map(ledgerFromRow).reverse();
  }
  return loadStore().ledger.filter((e) => e.userId === userId).slice().reverse();
}

/* ---------------- pages ---------------- */

// Phase 12: canonical slug form, used for BOTH storage and lookup so
// the two can never drift apart. Root cause of the Bangla-slug 404:
// Next.js hands dynamic route params to the page still PERCENT-ENCODED
// (verified on Next 15.5: params.slug for /s/<বাংলা> arrives as the
// literal string "%E0%A6%B8%E0%A7%8D…"), while the store holds the
// decoded Unicode string — the strict comparison never matched.
// A stored slug never contains '%', so percent-decoding an incoming
// slug is always safe: decoded input passes through unchanged, and a
// malformed '%' sequence keeps the original string. Decoding loops
// (max 3) so a double-encoded URL also resolves.
export function normalizeSlug(slug) {
  let sl = String(slug || '').trim();
  for (let i = 0; i < 3 && sl.includes('%'); i++) {
    try {
      const decoded = decodeURIComponent(sl);
      if (decoded === sl) break;
      sl = decoded;
    } catch {
      break; // malformed percent sequence — keep the string as-is
    }
  }
  return sl.trim().toLowerCase();
}

export async function createPage({ userId, title, slug, templateId, productId, productIds, sections, delivery, design }) {
  const page = {
    id: newId(), userId,
    title: String(title || '').trim(),
    slug: normalizeSlug(slug),
    templateId, productId: productId || null,
    productIds: Array.isArray(productIds) ? productIds.filter((x) => typeof x === 'string') : [],
    sections: sections || [],
    customDomain: null, // Phase 7: no custom domain until the owner connects one
    delivery: delivery || null, // Phase 10: checkout delivery settings
    design: design || null, // Phase 17: font/button design choices
    createdAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const row = await sbInsert('saas_pages', {
      id: page.id, user_id: userId, created_at: page.createdAt, ...pageToRow(page),
    });
    return pageFromRow(row) || page;
  }
  const s = loadStore();
  s.pages.push(page);
  saveStore();
  return page;
}
export async function getPageBySlug(slug) {
  const sl = normalizeSlug(slug);
  if (supabaseEnabled()) return pageFromRow(await sbOne('saas_pages', `?${eq('slug', sl)}`));
  return loadStore().pages.find((p) => p.slug === sl) || null;
}
// Phase 7: platform-wide lookup by connected custom-domain hostname
// (used by the middleware lookup route + the attach-time uniqueness
// check). Returns the page in ANY status — callers decide what
// 'pending' vs 'active' means for them (routing serves active only).
export async function getPageByCustomDomain(hostname) {
  const host = String(hostname || '').trim().toLowerCase();
  if (!host) return null;
  if (supabaseEnabled()) {
    return pageFromRow(await sbOne('saas_pages', `?${eq('custom_domain->>hostname', host)}`));
  }
  return loadStore().pages.find((p) => p.customDomain?.hostname === host) || null;
}
export async function getPageByIdForUser(id, userId) {
  if (supabaseEnabled()) {
    return pageFromRow(await sbOne('saas_pages', `?${eq('id', id)}&${eq('user_id', userId)}`));
  }
  return loadStore().pages.find((p) => p.id === id && p.userId === userId) || null;
}
export async function listPagesByUser(userId) {
  if (supabaseEnabled()) {
    return (await sbList('saas_pages', `?${eq('user_id', userId)}`)).map(pageFromRow);
  }
  return loadStore().pages.filter((p) => p.userId === userId);
}
export async function countPagesByUser(userId) {
  return (await listPagesByUser(userId)).length;
}
export async function updatePageForUser(id, userId, patch) {
  if (supabaseEnabled()) {
    return pageFromRow(await sbPatch('saas_pages',
      `?${eq('id', id)}&${eq('user_id', userId)}`, pageToRow(patch)));
  }
  const p = await getPageByIdForUser(id, userId);
  if (!p) return null;
  Object.assign(p, patch);
  saveStore();
  return p;
}
export async function deletePageForUser(id, userId) {
  if (supabaseEnabled()) {
    const rows = await sb('saas_pages', {
      method: 'DELETE',
      query: `?${eq('id', id)}&${eq('user_id', userId)}`,
      prefer: 'return=representation',
    });
    return !!(rows && rows.length);
  }
  const s = loadStore();
  const i = s.pages.findIndex((p) => p.id === id && p.userId === userId);
  if (i < 0) return false;
  s.pages.splice(i, 1);
  saveStore();
  return true;
}
export async function listAllPages() {
  if (supabaseEnabled()) return (await sbList('saas_pages')).map(pageFromRow);
  return [...loadStore().pages];
}

/* ---------------- products ---------------- */

export async function createProduct(input) {
  // Phase 9: the full product shape (lib/products.js semantics).
  // Legacy callers passing only { userId, name, price, imageUrl }
  // keep working — every other field takes its default, and the
  // gallery is derived from imageUrl.
  const images = Array.isArray(input.images)
    ? input.images.map((u) => String(u || '').trim()).filter(Boolean)
    : (input.imageUrl ? [String(input.imageUrl).trim()] : []);
  const product = {
    id: newId(), userId: input.userId,
    name: String(input.name || '').trim(),
    slug: String(input.slug || ''),
    subtitle: String(input.subtitle || ''),
    description: String(input.description || ''),
    category: String(input.category || ''),
    brand: String(input.brand || ''),
    price: Math.max(0, Math.trunc(Number(input.price) || 0)),
    regularPrice: Math.max(0, Math.trunc(Number(input.regularPrice) || 0)),
    imageUrl: images[0] || '',
    images,
    variants: Array.isArray(input.variants) ? input.variants : [],
    stock: input.stock === undefined ? null : input.stock,
    status: input.status === 'hidden' ? 'hidden' : 'active',
    sort: Number.isInteger(Number(input.sort)) ? Number(input.sort) : 0,
    createdAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const base = {
      id: product.id, user_id: product.userId, created_at: product.createdAt,
      ...productToRow(product),
    };
    try {
      return productFromRow(await sbInsert('saas_products', base)) || product;
    } catch (e) {
      if (!isMissingProductMetaColumn(e)) throw e;
      // Columns not in live DB yet: retry without them, meta in JSON.
      const { slug, category, brand, ...rest } = base;
      const row = await sbInsert('saas_products', {
        ...rest, variants: withProductMeta(product.variants, product),
      });
      return productFromRow(row) || product;
    }
  }
  const s = loadStore();
  s.products.push(product);
  saveStore();
  return product;
}
export async function getProductByIdForUser(id, userId) {
  if (supabaseEnabled()) {
    return productFromRow(await sbOne('saas_products', `?${eq('id', id)}&${eq('user_id', userId)}`));
  }
  return loadStore().products.find((p) => p.id === id && p.userId === userId) || null;
}
export async function getProductById(id) {
  if (supabaseEnabled()) return productFromRow(await sbOne('saas_products', `?${eq('id', id)}`));
  return loadStore().products.find((p) => p.id === id) || null;
}
export async function listProductsByUser(userId) {
  if (supabaseEnabled()) {
    return (await sbList('saas_products', `?${eq('user_id', userId)}`)).map(productFromRow);
  }
  return loadStore().products.filter((p) => p.userId === userId);
}
export async function updateProductForUser(id, userId, patch) {
  // Phase 9: generic patch over the full product shape (the API
  // route validates with lib/products.js cleanProductInput first).
  // The gallery's first image always re-derives imageUrl.
  const clean = { ...patch };
  delete clean.id;
  delete clean.userId;
  if (Array.isArray(clean.images)) {
    clean.images = clean.images.map((u) => String(u || '').trim()).filter(Boolean);
    clean.imageUrl = clean.images[0] || '';
  } else if (clean.imageUrl !== undefined) {
    clean.imageUrl = String(clean.imageUrl || '').trim();
    clean.images = clean.imageUrl ? [clean.imageUrl] : [];
  }
  if (clean.price !== undefined) clean.price = Math.max(0, Math.trunc(Number(clean.price) || 0));
  if (clean.regularPrice !== undefined) {
    clean.regularPrice = Math.max(0, Math.trunc(Number(clean.regularPrice) || 0));
  }
  if (supabaseEnabled()) {
    const rowPatch = productToRow(clean);
    if (!Object.keys(rowPatch).length) return getProductByIdForUser(id, userId);
    const query = `?${eq('id', id)}&${eq('user_id', userId)}`;
    try {
      // A variants-only patch must not wipe meta stored in the JSON.
      if (clean.variants !== undefined
        && clean.slug === undefined && clean.category === undefined
        && clean.brand === undefined) {
        const existing = await getProductByIdForUser(id, userId);
        if (existing && (existing.slug || existing.category || existing.brand)) {
          rowPatch.variants = withProductMeta(clean.variants, existing);
        }
      }
      return productFromRow(await sbPatch('saas_products', query, rowPatch));
    } catch (e) {
      if (!isMissingProductMetaColumn(e)) throw e;
      const existing = await getProductByIdForUser(id, userId);
      if (!existing) return null;
      const { slug, category, brand, ...rest } = rowPatch;
      const meta = {
        slug: clean.slug !== undefined ? clean.slug : existing.slug,
        category: clean.category !== undefined ? clean.category : existing.category,
        brand: clean.brand !== undefined ? clean.brand : existing.brand,
      };
      const variants = clean.variants !== undefined ? clean.variants : existing.variants;
      return productFromRow(await sbPatch('saas_products', query, {
        ...rest, variants: withProductMeta(variants, meta),
      }));
    }
  }
  const p = await getProductByIdForUser(id, userId);
  if (!p) return null;
  Object.assign(p, clean);
  saveStore();
  return p;
}
export async function deleteProductForUser(id, userId) {
  if (supabaseEnabled()) {
    const rows = await sb('saas_products', {
      method: 'DELETE',
      query: `?${eq('id', id)}&${eq('user_id', userId)}`,
      prefer: 'return=representation',
    });
    return !!(rows && rows.length);
  }
  const s = loadStore();
  const i = s.products.findIndex((p) => p.id === id && p.userId === userId);
  if (i < 0) return false;
  s.products.splice(i, 1);
  saveStore();
  return true;
}

/* ---------------- media library (Phase 9) ---------------- */
// One record per uploaded file; the bytes live in storage
// (lib/media.js). Records are ALWAYS tenant-scoped: a tenant's
// picker only ever lists their own uploads, even though the
// storage bucket itself is public.

export async function createMedia({ userId, name, url, path: relPath, size, contentType }) {
  const media = {
    id: newId(), userId,
    name: String(name || '').slice(0, 200),
    url: String(url || ''),
    path: String(relPath || ''),
    size: Number(size) || 0,
    contentType: String(contentType || ''),
    createdAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const row = await sbInsert('saas_media', {
      id: media.id, user_id: userId, created_at: media.createdAt, ...mediaToRow(media),
    });
    return mediaFromRow(row) || media;
  }
  const s = loadStore();
  s.media.push(media);
  saveStore();
  return media;
}
export async function listMediaByUser(userId) {
  if (supabaseEnabled()) {
    return (await sbList('saas_media', `?${eq('user_id', userId)}`)).map(mediaFromRow).reverse();
  }
  return loadStore().media.filter((m) => m.userId === userId).slice().reverse();
}
export async function getMediaByIdForUser(id, userId) {
  if (supabaseEnabled()) {
    return mediaFromRow(await sbOne('saas_media', `?${eq('id', id)}&${eq('user_id', userId)}`));
  }
  return loadStore().media.find((m) => m.id === id && m.userId === userId) || null;
}
export async function deleteMediaForUser(id, userId) {
  if (supabaseEnabled()) {
    const rows = await sb('saas_media', {
      method: 'DELETE',
      query: `?${eq('id', id)}&${eq('user_id', userId)}`,
      prefer: 'return=representation',
    });
    return !!(rows && rows.length);
  }
  const s = loadStore();
  const i = s.media.findIndex((m) => m.id === id && m.userId === userId);
  if (i < 0) return false;
  s.media.splice(i, 1);
  saveStore();
  return true;
}

/* ---------------- orders ---------------- */

export async function createOrder({
  userId, pageId, productId, customerName, phone, address, quantity, total,
  items = null, subtotal = null, deliveryCharge = 0, ip = null,
  fbp = null, fbc = null, userAgent = null, customFields = [],
}) {
  const qty = Math.max(1, Number(quantity) || 1);
  const tot = Math.max(0, Number(total) || 0);
  const dc = Math.max(0, Number(deliveryCharge) || 0);
  const order = {
    id: newId(), userId, pageId, productId: productId || null,
    customerName: String(customerName || '').trim(),
    phone: String(phone || '').trim(),
    address: String(address || '').trim(),
    quantity: qty,
    total: tot,
    // Phase 6A: items snapshot + money split for invoice/CSV. SaaS
    // checkout has no delivery-charge model yet, so deliveryCharge
    // defaults to 0 and subtotal defaults to total − deliveryCharge.
    items: Array.isArray(items) ? items : null,
    customFields: Array.isArray(customFields) ? customFields : [],
    subtotal: subtotal == null ? Math.max(0, tot - dc) : Math.max(0, Number(subtotal) || 0),
    deliveryCharge: dc,
    ip: ip || null,
    courierProvider: null, courierConsignmentId: null,
    courierStatus: null, courierError: null,
    fbp: fbp || null, fbc: fbc || null, userAgent: userAgent || null,
    purchaseSentAt: null, purchaseError: null,
    tiktokPurchaseSentAt: null, tiktokPurchaseError: null,
    status: 'pending',
    createdAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const row = await sbInsert('saas_orders', {
      id: order.id, user_id: userId, page_id: pageId || null, product_id: order.productId,
      customer_name: order.customerName, phone: order.phone, address: order.address,
      quantity: order.quantity, total: order.total, status: order.status,
      items: order.items, subtotal: order.subtotal,
      ...(order.customFields.length ? { custom_fields: order.customFields } : {}),
      delivery_charge: order.deliveryCharge, ip: order.ip,
      fbp: order.fbp, fbc: order.fbc, user_agent: order.userAgent,
      created_at: order.createdAt,
    });
    return orderFromRow(row) || order;
  }
  const s = loadStore();
  s.orders.push(order);
  saveStore();
  return order;
}
// JSON-mode records are returned by reference elsewhere; order reads
// additionally normalise the status (legacy 'confirmed' →
// 'processing') without mutating the stored row.
const withCanonicalStatus = (o) => ({ ...o, status: normalizeStatus(o.status) });
export async function listOrdersByUser(userId) {
  if (supabaseEnabled()) {
    return (await sbList('saas_orders', `?${eq('user_id', userId)}`)).map(orderFromRow).reverse();
  }
  return loadStore().orders.filter((o) => o.userId === userId).slice().reverse()
    .map(withCanonicalStatus);
}
export async function getOrderByIdForUser(id, userId) {
  if (supabaseEnabled()) {
    return orderFromRow(await sbOne('saas_orders', `?${eq('id', id)}&${eq('user_id', userId)}`));
  }
  const o = loadStore().orders.find((x) => x.id === id && x.userId === userId);
  return o ? withCanonicalStatus(o) : null;
}
// Generic tenant-scoped order patch (status changes, courier
// write-back). The patch is whitelisted through orderToRow in
// Supabase mode; JSON mode assigns the same camelCase keys.
export async function updateOrderForUser(id, userId, patch) {
  const clean = { ...patch };
  if (clean.status !== undefined) clean.status = normalizeStatus(clean.status);
  if (supabaseEnabled()) {
    return orderFromRow(await sbPatch('saas_orders',
      `?${eq('id', id)}&${eq('user_id', userId)}`, orderToRow(clean)));
  }
  const s = loadStore();
  const o = s.orders.find((x) => x.id === id && x.userId === userId);
  if (!o) return null;
  Object.assign(o, clean);
  saveStore();
  return o;
}
export async function updateOrderStatusForUser(id, userId, status) {
  return updateOrderForUser(id, userId, { status });
}
// Order Protection cooldown lookup — PER TENANT by construction: the
// same phone ordering from a DIFFERENT shop never matches here.
// Fetched by (user_id, phone) and time-filtered in JS so both
// backends share identical semantics.
export async function findRecentOrderByPhoneForUser(userId, phone, sinceIso) {
  const since = new Date(sinceIso).getTime();
  let rows;
  if (supabaseEnabled()) {
    rows = (await sbList('saas_orders', `?${eq('user_id', userId)}&${eq('phone', phone)}`)).map(orderFromRow);
  } else {
    rows = loadStore().orders.filter((o) => o.userId === userId && o.phone === phone);
  }
  const hit = rows
    .filter((o) => new Date(o.createdAt).getTime() >= since)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  return hit || null;
}
export async function listAllOrders() {
  if (supabaseEnabled()) return (await sbList('saas_orders')).map(orderFromRow);
  return [...loadStore().orders].map(withCanonicalStatus);
}

/* ---------------- incomplete-order leads (Phase 6B) ---------------- */
// Ported from the demo's incomplete_orders helpers, rewritten to the
// SaaS store pattern: EVERY function is tenant-scoped (userId), both
// backends share identical semantics (fetched by eq filters, then
// sorted/filtered in JS — same approach as the cooldown lookup, so
// no PostgREST-operator dependence).

export async function getIncompleteLeadBySessionForUser(userId, sessionId) {
  if (supabaseEnabled()) {
    return leadFromRow(await sbOne('saas_incomplete_leads',
      `?${eq('user_id', userId)}&${eq('session_id', sessionId)}`));
  }
  return loadStore().incompleteLeads.find(
    (l) => l.userId === userId && l.sessionId === sessionId) || null;
}

// Capture upsert keyed by (tenant, session). An existing PENDING lead
// only refreshes the customer/cart fields; 'converted' and
// 'discarded' leads are terminal — capture never touches them again
// (the demo's converted-immutability rule, extended to discarded so a
// still-open checkout tab can't resurrect a lead the tenant threw
// away). Returns { lead, created }.
export async function upsertIncompleteLeadForUser({
  userId, pageId = null, pageSlug = null, sessionId,
  customerName, phone, address, items = [], subtotal = 0,
}) {
  const existing = await getIncompleteLeadBySessionForUser(userId, sessionId);
  if (existing) {
    if (existing.status !== 'pending') return { lead: existing, created: false, skipped: true };
    const patch = {
      pageId, pageSlug,
      customerName: String(customerName || ''), phone: String(phone || ''),
      address: String(address || ''),
      items: Array.isArray(items) ? items : [],
      subtotal: Math.max(0, Number(subtotal) || 0),
    };
    const lead = await updateIncompleteLeadForUser(existing.id, userId, patch);
    return { lead: lead || existing, created: false };
  }
  const lead = {
    id: newId(), userId, pageId, pageSlug,
    sessionId: String(sessionId),
    customerName: String(customerName || ''),
    phone: String(phone || ''),
    address: String(address || ''),
    items: Array.isArray(items) ? items : [],
    subtotal: Math.max(0, Number(subtotal) || 0),
    status: 'pending', convertedOrderId: null,
    createdAt: nowISO(), updatedAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const row = await sbInsert('saas_incomplete_leads', {
      id: lead.id, user_id: userId, session_id: lead.sessionId,
      created_at: lead.createdAt, updated_at: lead.updatedAt,
      status: lead.status, converted_order_id: null,
      ...leadToRow(lead),
    });
    return { lead: leadFromRow(row) || lead, created: true };
  }
  const s = loadStore();
  s.incompleteLeads.push(lead);
  saveStore();
  return { lead, created: true };
}

// Newest still-pending lead for a phone AT THIS SHOP (order-time
// phone-fallback conversion — the demo's two-layer match, layer 2).
export async function findIncompleteLeadByPhoneForUser(userId, phone) {
  let rows;
  if (supabaseEnabled()) {
    rows = (await sbList('saas_incomplete_leads',
      `?${eq('user_id', userId)}&${eq('phone', phone)}`)).map(leadFromRow);
  } else {
    rows = loadStore().incompleteLeads.filter((l) => l.userId === userId && l.phone === phone);
  }
  // Newest = max createdAt; ties (same-millisecond captures) break
  // toward the later-fetched row, i.e. the later insert.
  let hit = null;
  rows.forEach((l, i) => {
    if (l.status !== 'pending') return;
    if (!hit || new Date(l.createdAt).getTime() >= new Date(hit.lead.createdAt).getTime()) {
      hit = { lead: l, i };
    }
  });
  return hit ? hit.lead : null;
}

export async function listIncompleteLeadsByUser(userId, { status = null } = {}) {
  let rows;
  if (supabaseEnabled()) {
    rows = (await sbList('saas_incomplete_leads', `?${eq('user_id', userId)}`)).map(leadFromRow);
  } else {
    rows = loadStore().incompleteLeads.filter((l) => l.userId === userId);
  }
  return rows
    .filter((l) => !status || l.status === status)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function updateIncompleteLeadForUser(id, userId, patch) {
  const clean = { ...patch };
  if (supabaseEnabled()) {
    return leadFromRow(await sbPatch('saas_incomplete_leads',
      `?${eq('id', id)}&${eq('user_id', userId)}`,
      { ...leadToRow(clean), updated_at: nowISO() }));
  }
  const s = loadStore();
  const l = s.incompleteLeads.find((x) => x.id === id && x.userId === userId);
  if (!l) return null;
  Object.assign(l, clean, { updatedAt: nowISO() });
  saveStore();
  return l;
}

export async function deleteIncompleteLeadForUser(id, userId) {
  if (supabaseEnabled()) {
    const rows = await sb('saas_incomplete_leads', {
      method: 'DELETE',
      query: `?${eq('id', id)}&${eq('user_id', userId)}`,
      prefer: 'return=representation',
    });
    return !!(rows && rows.length);
  }
  const s = loadStore();
  const i = s.incompleteLeads.findIndex((l) => l.id === id && l.userId === userId);
  if (i < 0) return false;
  s.incompleteLeads.splice(i, 1);
  saveStore();
  return true;
}

// Retention cleanup (demo parity): delete this tenant's PENDING
// leads CREATED before `beforeIso`. Runs opportunistically on
// capture hits — no cron, exactly like the demo. Returns the count.
export async function deleteStaleIncompleteLeadsForUser(userId, beforeIso) {
  const before = new Date(beforeIso).getTime();
  const stale = (await listIncompleteLeadsByUser(userId, { status: 'pending' }))
    .filter((l) => new Date(l.createdAt).getTime() < before);
  let deleted = 0;
  for (const l of stale) {
    if (await deleteIncompleteLeadForUser(l.id, userId)) deleted += 1;
  }
  return deleted;
}

/* ---------------- deposits ---------------- */

export async function createDeposit({ userId, method, trxId, amount }) {
  const dep = {
    id: newId(), userId,
    method: String(method || '').trim(),
    trxId: String(trxId || '').trim(),
    amount: Math.max(0, Number(amount) || 0),
    status: 'pending',
    createdAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const row = await sbInsert('saas_deposits', {
      id: dep.id, user_id: userId, method: dep.method, trx_id: dep.trxId,
      amount: dep.amount, status: dep.status, created_at: dep.createdAt,
    });
    return depositFromRow(row) || dep;
  }
  const s = loadStore();
  s.deposits.push(dep);
  saveStore();
  return dep;
}
export async function listDepositsByUser(userId) {
  if (supabaseEnabled()) {
    return (await sbList('saas_deposits', `?${eq('user_id', userId)}`)).map(depositFromRow).reverse();
  }
  return loadStore().deposits.filter((d) => d.userId === userId).slice().reverse();
}
export async function listAllDeposits() {
  if (supabaseEnabled()) return (await sbList('saas_deposits')).map(depositFromRow).reverse();
  return [...loadStore().deposits].reverse();
}
// Approve a pending deposit: credit the wallet + ledger, mark approved.
// Returns the deposit, or null when missing / already processed.
export async function approveDeposit(id) {
  if (supabaseEnabled()) {
    // The status=eq.pending filter makes double-approve impossible.
    const d = depositFromRow(await sbPatch('saas_deposits',
      `?${eq('id', id)}&${eq('status', 'pending')}`, { status: 'approved' }));
    if (!d) return null;
    await creditWallet(d.userId, d.amount, 'deposit', `${d.method} ডিপোজিট (${d.trxId})`, d.id);
    return d;
  }
  const s = loadStore();
  const d = s.deposits.find((x) => x.id === id);
  if (!d || d.status !== 'pending') return null;
  d.status = 'approved';
  saveStore();
  await creditWallet(d.userId, d.amount, 'deposit', `${d.method} ডিপোজিট (${d.trxId})`, d.id);
  return d;
}

export async function setDepositStatus(id, status) {
  if (supabaseEnabled()) {
    return depositFromRow(await sbPatch('saas_deposits', `?${eq('id', id)}`, { status }));
  }
  const s = loadStore();
  const d = s.deposits.find((x) => x.id === id);
  if (!d) return null;
  d.status = status;
  saveStore();
  return d;
}

/* ---------------- email outbox ---------------- */

export async function queueEmail({ userId, to, kind, subject, body }) {
  const mail = {
    id: newId(), userId: userId || null, to, kind, subject, body,
    status: 'queued', createdAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const row = await sbInsert('saas_email_outbox', {
      id: mail.id, user_id: mail.userId, to_email: to, kind, subject, body,
      status: mail.status, created_at: mail.createdAt,
    });
    return emailFromRow(row) || mail;
  }
  const s = loadStore();
  s.emailOutbox.push(mail);
  saveStore();
  return mail;
}
export async function markEmailSent(id) {
  if (supabaseEnabled()) {
    await sbPatch('saas_email_outbox', `?${eq('id', id)}`, { status: 'sent' });
    return;
  }
  const s = loadStore();
  const m = s.emailOutbox.find((x) => x.id === id);
  if (m) { m.status = 'sent'; saveStore(); }
}
export async function listOutbox() {
  if (supabaseEnabled()) return (await sbList('saas_email_outbox')).map(emailFromRow);
  return [...loadStore().emailOutbox];
}

/* ---------------- site settings (super admin, Phase 5) ---------------- */
// ONE global settings record: pricing override, support contacts,
// announcement, registration open/close. Raw stored object or null —
// defaults/merging live in lib/settings.js.
// Supabase: single row id='global' in saas_settings, payload in `data`.

export async function getSiteSettings() {
  if (supabaseEnabled()) {
    try {
      const row = await sbOne('saas_settings', `?${eq('id', 'global')}`);
      return row ? row.data || null : null;
    } catch {
      // FAIL-SAFE: reads must never break the site. If the saas_settings
      // table is missing (setup SQL not re-run yet) or PostgREST errors
      // for any reason, degrade to null → lib/settings.js falls back to
      // the lib/plans.js defaults. Writes (updateSiteSettings) still
      // surface errors to the Super Admin.
      return null;
    }
  }
  return loadStore().settings || null;
}

// Merge `patch` into the stored record (sets updatedAt) and persist.
export async function updateSiteSettings(patch) {
  const merged = { ...((await getSiteSettings()) || {}), ...patch, updatedAt: nowISO() };
  if (supabaseEnabled()) {
    const existing = await sbOne('saas_settings', `?${eq('id', 'global')}`);
    if (existing) {
      await sbPatch('saas_settings', `?${eq('id', 'global')}`, { data: merged, updated_at: merged.updatedAt });
    } else {
      await sbInsert('saas_settings', { id: 'global', data: merged, updated_at: merged.updatedAt });
    }
    return merged;
  }
  const s = loadStore();
  s.settings = merged;
  saveStore();
  return merged;
}

/* ---------------- super admins + activity (Phase 8) ---------------- */
// Named staff accounts for the /super area (semantics in
// lib/admins.js) and the audit trail of what they (or the master) did.
// Supabase tables: saas_admins / saas_admin_activity.

export async function createAdmin({ name, email, passwordHash, role, permissions }) {
  const admin = {
    id: newId(),
    name: String(name || '').trim(),
    email: String(email || '').trim().toLowerCase(),
    passwordHash,
    role: role || 'custom',
    permissions: Array.isArray(permissions) ? permissions : [],
    status: 'active',
    failedLogins: 0, lockUntil: null, lastLoginAt: null,
    createdAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const row = await sbInsert('saas_admins', { id: admin.id, created_at: admin.createdAt, ...adminToRow(admin) });
    return adminFromRow(row) || admin;
  }
  const s = loadStore();
  s.admins.push(admin);
  saveStore();
  return admin;
}
export async function getAdminByEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (supabaseEnabled()) return adminFromRow(await sbOne('saas_admins', `?${eq('email', e)}`));
  return (loadStore().admins || []).find((a) => a.email === e) || null;
}
export async function getAdminById(id) {
  if (supabaseEnabled()) return adminFromRow(await sbOne('saas_admins', `?${eq('id', id)}`));
  return (loadStore().admins || []).find((a) => a.id === id) || null;
}
export async function updateAdmin(id, patch) {
  if (supabaseEnabled()) {
    return adminFromRow(await sbPatch('saas_admins', `?${eq('id', id)}`, adminToRow(patch)));
  }
  const s = loadStore();
  const a = (s.admins || []).find((x) => x.id === id);
  if (!a) return null;
  Object.assign(a, patch);
  saveStore();
  return a;
}
export async function listAdmins() {
  if (supabaseEnabled()) return (await sbList('saas_admins')).map(adminFromRow);
  return [...(loadStore().admins || [])];
}
export async function deleteAdmin(id) {
  if (supabaseEnabled()) {
    await sb('saas_admins', { method: 'DELETE', query: `?${eq('id', id)}` });
    return;
  }
  const s = loadStore();
  s.admins = (s.admins || []).filter((a) => a.id !== id);
  saveStore();
}

export async function logAdminActivity({ actorKind, actorId = null, actorName = '', action, detail = '' }) {
  const entry = {
    id: newId(),
    actorKind: actorKind === 'master' ? 'master' : 'admin',
    actorId: actorId || null,
    actorName: String(actorName || ''),
    action: String(action || ''),
    detail: String(detail || ''),
    createdAt: nowISO(),
  };
  if (supabaseEnabled()) {
    const row = await sbInsert('saas_admin_activity', {
      id: entry.id, actor_kind: entry.actorKind, actor_id: entry.actorId,
      actor_name: entry.actorName, action: entry.action, detail: entry.detail,
      created_at: entry.createdAt,
    });
    return activityFromRow(row) || entry;
  }
  const s = loadStore();
  s.adminActivity.push(entry);
  saveStore();
  return entry;
}
// Newest first.
export async function listAdminActivity(limit = 50) {
  const n = Math.max(1, Math.min(200, Number(limit) || 50));
  if (supabaseEnabled()) {
    const rows = (await sbList('saas_admin_activity')).map(activityFromRow);
    return rows.slice(-n).reverse();
  }
  return [...(loadStore().adminActivity || [])].slice(-n).reverse();
}
