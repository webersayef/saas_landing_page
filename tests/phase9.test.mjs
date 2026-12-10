// Phase 9 tests — full product system (validation, variation +
// offer price math), media library (record scoping, upload
// validation, local storage round-trip), page→product attachment
// (resolution + legacy fallback) and the order recompute the
// public endpoints run. JSON backend, throwaway store + uploads.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = path.join(os.tmpdir(), `landing-saas-9-${process.pid}.json`);
const uploadsDir = path.join(os.tmpdir(), `landing-saas-9-uploads-${process.pid}`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SAAS_UPLOADS_DIR = uploadsDir;
process.env.SESSION_SECRET = ['phase9', 'test', 'secret'].join('-');

const store = await import('../lib/store.js');
const P = await import('../lib/products.js');
const M = await import('../lib/media.js');
const { hashPassword } = await import('../lib/passwords.js');
const { buildSections } = await import('../lib/templates.js');

before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });
after(() => {
  try { fs.unlinkSync(tmp); } catch {}
  try { fs.rmSync(uploadsDir, { recursive: true, force: true }); } catch {}
});

let seq = 0;
async function makeUser() {
  seq += 1;
  return await store.createUser({
    name: `U${seq}`, email: `u${seq}@9.dev`, shopName: `Shop ${seq}`,
    passwordHash: hashPassword('secret1'),
  });
}

const VARIANTS = [{
  name: 'সাইজ',
  options: [
    { label: 'স্ট্যান্ডার্ড', price_delta: 0, sku: '' },
    { label: 'বড়', price_delta: 150, sku: 'BIG' },
  ],
}];

/* ---------- product input validation ---------- */

test('9 validation: full form cleans gallery/variants/stock; discount %', () => {
  const v = P.cleanProductInput({
    name: '  হানি নাট ', subtitle: 'খাঁটি', description: 'বিবরণ',
    price: '1250', regularPrice: 1800,
    images: [' /a.jpg ', '/b.jpg', ''],
    variants: [{
      name: ' সাইজ ',
      options: [
        { label: 'ছোট', price_delta: '-50' },
        { label: 'বড়', price_delta: 0 },
      ],
    }],
    stock: '', status: 'hidden', sort: 3,
  });
  assert.ok(v.ok);
  assert.equal(v.product.name, 'হানি নাট');
  assert.deepEqual(v.product.images, ['/a.jpg', '/b.jpg']);
  assert.equal(v.product.imageUrl, '/a.jpg');
  assert.equal(v.product.variants[0].name, 'সাইজ');
  assert.deepEqual(v.product.variants[0].options, [
    { label: 'ছোট', price_delta: -50, sku: '' },
    { label: 'বড়', price_delta: 0, sku: '' },
  ]);
  // A group whose only option has a blank label is invalid input.
  assert.equal(P.cleanProductInput({
    name: 'X', price: 100,
    variants: [{ name: 'সাইজ', options: [{ label: '', price_delta: 0 }] }],
  }).ok, false);
  assert.equal(v.product.stock, null); // blank = untracked
  assert.equal(v.product.status, 'hidden');
  assert.equal(P.discountPercent(v.product), 31); // 1250 vs 1800
  assert.equal(P.discountPercent({ price: 500, regularPrice: 0 }), 0);
});

test('9 validation: errors + partial PATCH mode', () => {
  assert.equal(P.cleanProductInput({ price: 100 }).ok, false); // no name
  assert.equal(P.cleanProductInput({ name: 'X' }).ok, false); // no price
  assert.equal(P.cleanProductInput({ name: 'X', price: 100, images: Array(13).fill('/a.jpg') }).ok, false);
  assert.equal(P.cleanProductInput({ name: 'X', price: 100, stock: -1 }).ok, false);
  const partial = P.cleanProductInput({ price: 900 }, { partial: true });
  assert.ok(partial.ok);
  assert.deepEqual(partial.product, { price: 900 });
  const partialBad = P.cleanProductInput({ name: '   ' }, { partial: true });
  assert.equal(partialBad.ok, false);
});

/* ---------- store round-trip (rich + legacy shapes) ---------- */

test('9 store: rich product round-trip + legacy defaults + patch re-derives image', async () => {
  const u = await makeUser();
  const p = await store.createProduct({
    userId: u.id, name: 'রিচ', subtitle: 'সাব', description: 'ডেস্ক',
    price: 1250, regularPrice: 1800, images: ['/1.jpg', '/2.jpg'],
    variants: VARIANTS, stock: 7, status: 'active', sort: 1,
  });
  const got = await store.getProductByIdForUser(p.id, u.id);
  assert.deepEqual(got.images, ['/1.jpg', '/2.jpg']);
  assert.equal(got.imageUrl, '/1.jpg');
  assert.equal(got.variants[0].options[1].price_delta, 150);
  assert.equal(got.stock, 7);
  assert.equal(got.regularPrice, 1800);

  const legacy = await store.createProduct({ userId: u.id, name: 'লিগ্যাসি', price: 300, imageUrl: '/old.jpg' });
  const lg = await store.getProductByIdForUser(legacy.id, u.id);
  assert.deepEqual(lg.images, ['/old.jpg']);
  assert.equal(lg.status, 'active');
  assert.equal(lg.stock, null);
  assert.deepEqual(lg.variants, []);

  const patched = await store.updateProductForUser(p.id, u.id, { images: ['/9.jpg'], price: 999 });
  assert.equal(patched.imageUrl, '/9.jpg');
  assert.equal(patched.price, 999);
  // Another tenant cannot patch it.
  const u2 = await makeUser();
  assert.equal(await store.updateProductForUser(p.id, u2.id, { price: 1 }), null);
});

/* ---------- variation + offer price math ---------- */

test('9 price math: offer price + variation delta × qty; variant errors', () => {
  const product = {
    id: 'p1', name: 'প্রোডাক্ট', price: 1250, regularPrice: 1800,
    images: [], variants: VARIANTS, status: 'active', stock: null,
  };
  const ok = P.priceOrderLine([product], {
    productId: 'p1', variants: { 'সাইজ': 'বড়' }, quantity: 2,
  });
  assert.ok(ok.ok);
  assert.equal(ok.unitPrice, 1400); // 1250 offer + 150 delta
  assert.equal(ok.subtotal, 2800);
  assert.equal(ok.item.price, 1400);
  assert.equal(ok.item.variant, 'সাইজ: বড়');

  const missing = P.priceOrderLine([product], { productId: 'p1', variants: {}, quantity: 1 });
  assert.equal(missing.ok, false);
  assert.match(missing.error, /সাইজ/);
  const bogus = P.priceOrderLine([product], {
    productId: 'p1', variants: { 'সাইজ': 'XXL' }, quantity: 1,
  });
  assert.equal(bogus.ok, false);

  // No productId → the only/first sellable product; qty clamps to 99.
  const dflt = P.priceOrderLine([product], { variants: { 'সাইজ': 'স্ট্যান্ডার্ড' }, quantity: 500 });
  assert.ok(dflt.ok);
  assert.equal(dflt.quantity, 99);
  assert.equal(dflt.subtotal, 1250 * 99);

  // A product the page does not sell is rejected.
  const foreign = P.priceOrderLine([product], { productId: 'other', quantity: 1 });
  assert.equal(foreign.ok, false);
});

/* ---------- attach resolution + legacy fallback ---------- */

test('9 attach: attachments win, legacy productId falls back, hidden filtered', async () => {
  const u = await makeUser();
  const a = await store.createProduct({ userId: u.id, name: 'A', price: 100, imageUrl: '' });
  const b = await store.createProduct({ userId: u.id, name: 'B', price: 200, imageUrl: '' });
  const hidden = await store.createProduct({
    userId: u.id, name: 'H', price: 300, imageUrl: '', status: 'hidden',
  });
  const mine = await store.listProductsByUser(u.id);

  // Legacy page: no attachments → the single linked product.
  const legacyPage = await store.createPage({
    userId: u.id, title: 'L', slug: `legacy-${seq}`, templateId: 'classic-sales',
    productId: a.id, sections: buildSections('classic-sales', a),
  });
  const legacyRes = P.resolvePageProducts(legacyPage, mine);
  assert.equal(legacyRes.attached, false);
  assert.deepEqual(legacyRes.products.map((p) => p.id), [a.id]);

  // Attached page: attach order is display order; a stale id is
  // skipped and the legacy productId is NOT auto-included.
  const attachedPage = await store.createPage({
    userId: u.id, title: 'T', slug: `attached-${seq}`, templateId: 'classic-sales',
    productId: a.id, productIds: [b.id, 'stale-id', hidden.id],
    sections: buildSections('classic-sales', b),
  });
  const attRes = P.resolvePageProducts(attachedPage, mine);
  assert.equal(attRes.attached, true);
  assert.deepEqual(attRes.products.map((p) => p.id), [b.id, hidden.id]);
  // …but hidden products never become sellable.
  assert.deepEqual(P.orderableProducts(attachedPage, mine).map((p) => p.id), [b.id]);

  // Patching the attach list through the store works too.
  const cleared = await store.updatePageForUser(attachedPage.id, u.id, { productIds: [] });
  assert.deepEqual(cleared.productIds, []);
  assert.deepEqual(P.resolvePageProducts(cleared, mine).products.map((p) => p.id), [a.id]);
});

/* ---------- media: validation, scoping, local storage ---------- */

test('9 media: upload validation (type + 5MB) and tenant scoping', async () => {
  assert.equal(M.validateUpload({ contentType: 'image/png', size: 1024 }).ok, true);
  assert.equal(M.validateUpload({ contentType: 'text/plain', size: 1024 }).ok, false);
  assert.equal(M.validateUpload({ contentType: 'image/png', size: M.MAX_UPLOAD_BYTES + 1 }).ok, false);
  assert.equal(M.validateUpload({ contentType: 'image/png', size: 0 }).ok, false);

  const u1 = await makeUser();
  const u2 = await makeUser();
  const m1 = await store.createMedia({
    userId: u1.id, name: 'a.png', url: '/x/a.png', path: `${u1.id}/a.png`,
    size: 10, contentType: 'image/png',
  });
  await store.createMedia({
    userId: u2.id, name: 'b.png', url: '/x/b.png', path: `${u2.id}/b.png`,
    size: 10, contentType: 'image/png',
  });
  assert.deepEqual((await store.listMediaByUser(u1.id)).map((m) => m.id), [m1.id]);
  assert.equal(await store.getMediaByIdForUser(m1.id, u2.id), null);
  assert.equal(await store.deleteMediaForUser(m1.id, u2.id), false);
  assert.equal(await store.deleteMediaForUser(m1.id, u1.id), true);
});

test('9 media: local upload stores bytes under the tenant prefix and serves them back', async () => {
  const u = await makeUser();
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const stored = await M.storeUpload(u.id, png, 'image/png', 'png');
  assert.ok(stored.ok);
  assert.ok(stored.path.startsWith(`${u.id}/`));
  assert.ok(stored.url.startsWith(`/api/media/file/${u.id}/`));
  const name = stored.path.split('/')[1];
  const back = M.readLocalUpload(u.id, name);
  assert.ok(back);
  assert.equal(back.contentType, 'image/png');
  assert.ok(back.buffer.equals(png));
  // Traversal / foreign shapes never resolve.
  assert.equal(M.readLocalUpload(u.id, '../secret.png'), null);
  assert.equal(M.readLocalUpload('..', name), null);
  await M.deleteStoredFile(stored.path);
  assert.equal(M.readLocalUpload(u.id, name), null);
});

/* ---------- order recompute end-to-end (route logic, store level) ---------- */

test('9 order: attached product + variation recompute lands in the order snapshot', async () => {
  const u = await makeUser();
  const main = await store.createProduct({
    userId: u.id, name: 'মূল', price: 1250, regularPrice: 1800,
    images: ['/m1.jpg', '/m2.jpg'], variants: VARIANTS, imageUrl: '',
  });
  const second = await store.createProduct({ userId: u.id, name: 'দ্বিতীয়', price: 800, imageUrl: '' });
  const page = await store.createPage({
    userId: u.id, title: 'P', slug: `order-${seq}`, templateId: 'classic-sales',
    productId: main.id, productIds: [second.id, main.id],
    sections: buildSections('classic-sales', main),
  });

  // Exactly what POST /api/public/order does before createOrder.
  const sellable = P.orderableProducts(page, await store.listProductsByUser(page.userId));
  const priced = P.priceOrderLine(sellable, {
    productId: main.id, variants: { 'সাইজ': 'বড়' }, quantity: 2,
  });
  assert.ok(priced.ok);
  const order = await store.createOrder({
    userId: page.userId, pageId: page.id, productId: priced.product.id,
    customerName: 'কাস্টমার', phone: '01712345678', address: 'ঢাকা',
    quantity: priced.quantity, total: priced.subtotal,
    items: [priced.item], subtotal: priced.subtotal, deliveryCharge: 0, ip: null,
  });
  assert.equal(order.total, 2800); // (1250 + 150) × 2 — offer price, not regular 1800
  assert.equal(order.items[0].variant, 'সাইজ: বড়');
  assert.equal(order.productId, main.id);
});
