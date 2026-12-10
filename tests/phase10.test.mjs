// Phase 10 tests — full checkout: multi-line cart pricing with
// variations + offer prices, per-page delivery areas/charges, the
// free-delivery rule (qty / amount / product), server recompute
// ignoring client-sent totals, delivery-settings validation, and
// the thank-you summary scoping (slug-checked sessionStorage
// model). JSON backend, throwaway store.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = path.join(os.tmpdir(), `landing-saas-10-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SESSION_SECRET = 'phase10-test-secret';

const store = await import('../lib/store.js');
const C = await import('../lib/checkout.js');
const { hashPassword } = await import('../lib/passwords.js');

before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });
after(() => { try { fs.unlinkSync(tmp); } catch {} });

let seq = 0;
async function makeUser() {
  seq += 1;
  return await store.createUser({
    name: `U${seq}`, email: `u${seq}@10.dev`, shopName: `Shop ${seq}`,
    passwordHash: hashPassword('secret1'),
  });
}

// A: offer 900 (regular 1500) with a weight variation (+200).
// B: flat 500, no discount, no variants.
const A = {
  id: 'pA', name: 'মধু', price: 900, regularPrice: 1500,
  variants: [{
    name: 'ওজন',
    options: [
      { label: '৫০০ গ্রাম', price_delta: 0, sku: '' },
      { label: '১ কেজি', price_delta: 200, sku: '' },
    ],
  }],
};
const B = { id: 'pB', name: 'ঘি', price: 500, regularPrice: 500, variants: [] };
const PRODUCTS = [A, B];

test('getPageDelivery: defaults 60/120 + no rule; stored overrides win; junk falls back', () => {
  const dflt = C.getPageDelivery({});
  assert.deepEqual(dflt.areas, [
    { id: 'inside', label: 'ঢাকার ভিতরে', charge: 60 },
    { id: 'outside', label: 'ঢাকার বাইরে', charge: 120 },
  ]);
  assert.equal(dflt.freeDelivery.enabled, false);

  const custom = C.getPageDelivery({
    delivery: {
      inside: 70, outside: 150,
      freeDelivery: { enabled: true, type: 'amount', threshold: 2000, productIds: [] },
    },
  });
  assert.equal(custom.areas[0].charge, 70);
  assert.equal(custom.areas[1].charge, 150);
  assert.equal(custom.freeDelivery.enabled, true);
  assert.equal(custom.freeDelivery.threshold, 2000);

  // Malformed stored values can never break the checkout.
  const junk = C.getPageDelivery({ delivery: { inside: -5, outside: 'x' } });
  assert.equal(junk.areas[0].charge, 60);
  assert.equal(junk.areas[1].charge, 120);
  // A rule that can never trigger reads as disabled (demo rule).
  const dead = C.getPageDelivery({
    delivery: { freeDelivery: { enabled: true, type: 'qty', threshold: 0 } },
  });
  assert.equal(dead.freeDelivery.enabled, false);
});

test('cleanDeliveryInput: validation + product-rule ownership filter', () => {
  const ok = C.cleanDeliveryInput(
    { inside: 60, outside: 120, freeDelivery: { enabled: false, type: 'qty', threshold: 0 } },
    ['pA'],
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.delivery.inside, 60);

  assert.equal(C.cleanDeliveryInput({ inside: -1, outside: 120 }).ok, false);
  assert.equal(C.cleanDeliveryInput({ inside: 60.5, outside: 120 }).ok, false);
  // Enabled amount rule without a threshold is meaningless → error.
  assert.equal(
    C.cleanDeliveryInput({ inside: 60, outside: 120, freeDelivery: { enabled: true, type: 'amount', threshold: 0 } }).ok,
    false,
  );
  // Product rule: foreign ids are dropped; none left → error.
  assert.equal(
    C.cleanDeliveryInput(
      { inside: 60, outside: 120, freeDelivery: { enabled: true, type: 'product', productIds: ['someone-elses'] } },
      ['pA', 'pB'],
    ).ok,
    false,
  );
  const prod = C.cleanDeliveryInput(
    { inside: 60, outside: 120, freeDelivery: { enabled: true, type: 'product', productIds: ['pA', 'foreign'] } },
    ['pA', 'pB'],
  );
  assert.equal(prod.ok, true);
  assert.deepEqual(prod.delivery.freeDelivery.productIds, ['pA']);
});

test('priceOrderLines: multi-item math with variations + savings', () => {
  const r = C.priceOrderLines(PRODUCTS, [
    { productId: 'pA', quantity: 2, variants: { 'ওজন': '১ কেজি' } },
    { productId: 'pB', quantity: 1 },
  ]);
  assert.equal(r.ok, true);
  // A unit = 900 + 200 = 1100 ×2 = 2200; B = 500 → subtotal 2700.
  assert.equal(r.subtotal, 2700);
  assert.equal(r.totalQty, 3);
  // Savings: A (1500 − 1100) × 2 = 800; B has no discount.
  assert.equal(r.savings, 800);
  assert.equal(r.items.length, 2);
  assert.equal(r.items[0].price, 1100);
  assert.equal(r.items[0].variant, 'ওজন: ১ কেজি');
  assert.equal(r.items[1].price, 500);
});

test('priceOrderLines: client-sent prices/totals are ignored (tamper-proof)', () => {
  const r = C.priceOrderLines(PRODUCTS, [
    { productId: 'pA', quantity: 2, variants: { 'ওজন': '১ কেজি' }, price: 1, total: 1 },
    { productId: 'pB', quantity: 1, price: 0, subtotal: 0 },
  ]);
  assert.equal(r.ok, true);
  assert.equal(r.subtotal, 2700);
});

test('priceOrderLines: bad variant / unknown product / empty cart rejected', () => {
  assert.equal(
    C.priceOrderLines(PRODUCTS, [{ productId: 'pA', quantity: 1, variants: { 'ওজন': '৫ কেজি' } }]).ok,
    false,
  );
  assert.equal(C.priceOrderLines(PRODUCTS, [{ productId: 'nope', quantity: 1 }]).ok, false);
  assert.equal(C.priceOrderLines(PRODUCTS, []).ok, false);
  // A missing variant pick is an error too (every group must resolve).
  assert.equal(C.priceOrderLines(PRODUCTS, [{ productId: 'pA', quantity: 1 }]).ok, false);
});

test('isFreeDelivery: qty / amount / product modes', () => {
  const lines = [
    { product: A, quantity: 2 },
    { product: B, quantity: 1 },
  ];
  assert.equal(C.isFreeDelivery({ enabled: true, type: 'qty', threshold: 3, productIds: [] }, lines, 2700), true);
  assert.equal(C.isFreeDelivery({ enabled: true, type: 'qty', threshold: 4, productIds: [] }, lines, 2700), false);
  assert.equal(C.isFreeDelivery({ enabled: true, type: 'amount', threshold: 2700, productIds: [] }, lines, 2700), true);
  assert.equal(C.isFreeDelivery({ enabled: true, type: 'amount', threshold: 2701, productIds: [] }, lines, 2700), false);
  assert.equal(C.isFreeDelivery({ enabled: true, type: 'product', threshold: 0, productIds: ['pB'] }, lines, 2700), true);
  assert.equal(C.isFreeDelivery({ enabled: true, type: 'product', threshold: 0, productIds: ['pZ'] }, lines, 2700), false);
  assert.equal(C.isFreeDelivery({ enabled: false, type: 'qty', threshold: 1, productIds: [] }, lines, 2700), false);
  assert.equal(C.isFreeDelivery(null, lines, 2700), false);
});

test('computeDelivery: area charges, free rule zeroes the charge, legacy no-area', () => {
  const delivery = C.getPageDelivery({
    delivery: {
      inside: 60, outside: 120,
      freeDelivery: { enabled: true, type: 'amount', threshold: 3000, productIds: [] },
    },
  });
  const priced = C.priceOrderLines(PRODUCTS, [
    { productId: 'pA', quantity: 2, variants: { 'ওজন': '১ কেজি' } },
    { productId: 'pB', quantity: 1 },
  ]);
  // Subtotal 2700 < 3000 → outside charge applies: total 2820.
  const dc = C.computeDelivery(delivery, { lines: priced.lines, subtotal: priced.subtotal, areaId: 'outside' });
  assert.equal(dc.ok, true);
  assert.equal(dc.deliveryCharge, 120);
  assert.equal(dc.freeApplied, false);
  assert.equal(dc.area.label, 'ঢাকার বাইরে');
  assert.equal(priced.subtotal + dc.deliveryCharge, 2820);

  // Bigger cart crosses the threshold → delivery 0.
  const big = C.priceOrderLines(PRODUCTS, [
    { productId: 'pA', quantity: 3, variants: { 'ওজন': '১ কেজি' } },
  ]);
  const dcFree = C.computeDelivery(delivery, { lines: big.lines, subtotal: big.subtotal, areaId: 'inside' });
  assert.equal(dcFree.deliveryCharge, 0);
  assert.equal(dcFree.freeApplied, true);

  // Unknown area is an error; no area (legacy form) charges nothing.
  assert.equal(
    C.computeDelivery(delivery, { lines: priced.lines, subtotal: priced.subtotal, areaId: 'moon' }).ok,
    false,
  );
  const legacy = C.computeDelivery(delivery, { lines: priced.lines, subtotal: priced.subtotal });
  assert.equal(legacy.deliveryCharge, 0);
  assert.equal(legacy.area, null);
});

test('store: page delivery settings round-trip (JSON backend)', async () => {
  const user = await makeUser();
  const v = C.cleanDeliveryInput(
    { inside: 70, outside: 130, freeDelivery: { enabled: true, type: 'qty', threshold: 3, productIds: [] } },
    [],
  );
  assert.equal(v.ok, true);
  const page = await store.createPage({
    userId: user.id, title: 'চেকআউট পেজ', slug: `co-${seq}`,
    templateId: 'classic-sales', productId: null, sections: [], delivery: v.delivery,
  });
  assert.deepEqual(page.delivery, v.delivery);
  const reread = await store.getPageBySlug(page.slug);
  assert.deepEqual(reread.delivery, v.delivery);
  const cleared = await store.updatePageForUser(page.id, user.id, { delivery: null });
  assert.equal(cleared.delivery, null);
  // Another tenant cannot patch the page (and its delivery).
  const other = await makeUser();
  assert.equal(await store.updatePageForUser(page.id, other.id, { delivery: v.delivery }), null);
});

test('thankYouSummaryFor: slug-scoped, shape-checked sessionStorage summary', () => {
  const summary = {
    orderId: 'ord-123', slug: 'my-shop', shopName: 'আমার শপ',
    items: [{ name: 'মধু', variant: 'ওজন: ১ কেজি', price: 1100, quantity: 2 }],
    subtotal: 2200, deliveryCharge: 120, total: 2320, savings: 800,
    areaLabel: 'ঢাকার বাইরে',
  };
  const ok = C.thankYouSummaryFor(JSON.stringify(summary), 'my-shop');
  assert.equal(ok.total, 2320);
  assert.equal(ok.items[0].variant, 'ওজন: ১ কেজি');
  // Another shop's leftover summary is never shown on this page.
  assert.equal(C.thankYouSummaryFor(JSON.stringify(summary), 'other-shop'), null);
  // Garbage / incomplete payloads fall back cleanly.
  assert.equal(C.thankYouSummaryFor('not json', 'my-shop'), null);
  assert.equal(C.thankYouSummaryFor(null, 'my-shop'), null);
  assert.equal(C.thankYouSummaryFor({ slug: 'my-shop', items: summary.items }, 'my-shop'), null);
  assert.equal(C.thankYouSummaryFor({ ...summary, items: [] }, 'my-shop'), null);
});
