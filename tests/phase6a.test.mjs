// Phase 6A tests — order status model, order protection (per-tenant),
// courier payloads + send write-back (fetch stubbed, NO real API
// calls), CSV export + invoice totals. JSON backend, throwaway store.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = path.join(os.tmpdir(), `landing-saas-6a-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SESSION_SECRET = 'test-secret';

const store = await import('../lib/store.js');
const { hashPassword } = await import('../lib/passwords.js');
const { normalizeStatus, statusLabel } = await import('../lib/order-status.js');
const prot = await import('../lib/order-protection.js');
const courier = await import('../lib/courier.js');
const { ordersToCsv, invoiceTotals, invoiceLines } = await import('../lib/order-export.js');

before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });
after(() => { try { fs.unlinkSync(tmp); } catch {} });

let seq = 0;
async function makeUser() {
  seq += 1;
  return await store.createUser({
    name: `U${seq}`, email: `u${seq}@6a.dev`, shopName: `Shop ${seq}`,
    passwordHash: hashPassword('secret1'),
  });
}
const HOUR = 3600 * 1000;

/* ---------- status model ---------- */

test('6a status: legacy confirmed reads as processing, unknown → pending', () => {
  assert.equal(normalizeStatus('confirmed'), 'processing');
  assert.equal(normalizeStatus('shipped'), 'shipped');
  assert.equal(normalizeStatus('on_hold'), 'on_hold');
  assert.equal(normalizeStatus('bogus'), 'pending');
  assert.equal(normalizeStatus(''), 'pending');
  assert.equal(statusLabel('confirmed'), 'প্রসেসিং');
  assert.equal(statusLabel('delivered'), 'ডেলিভার্ড');
});

/* ---------- phone validation / normalisation ---------- */

test('6a phone: isValidBdPhone + normalizeBdPhone', () => {
  assert.ok(prot.isValidBdPhone('01712345678'));
  assert.ok(prot.isValidBdPhone('01912345678'));
  assert.ok(!prot.isValidBdPhone('01212345678')); // 012 prefix not a BD mobile range
  assert.ok(!prot.isValidBdPhone('0171234567')); // 10 digits
  assert.ok(!prot.isValidBdPhone('017123456789')); // 12 digits
  assert.ok(!prot.isValidBdPhone('+8801712345678')); // raw intl form is NOT valid…
  assert.equal(prot.normalizeBdPhone('+8801712345678'), '01712345678'); // …but normalises to it
  assert.equal(prot.normalizeBdPhone('8801712345678'), '01712345678');
  assert.equal(prot.normalizeBdPhone('01712 345-678'), '01712345678');
  assert.ok(prot.isValidBdPhone(prot.normalizeBdPhone('+880 1712-345678')));
});

/* ---------- protection config + gate ---------- */

test('6a protection: defaults ON (3h cooldown), stored overrides win', () => {
  const d = prot.getProtectionSettings({});
  assert.equal(d.enabled, true);
  assert.equal(d.numberValidation, true);
  assert.equal(d.cooldownEnabled, true);
  assert.equal(d.cooldownHours, 3);
  const o = prot.getProtectionSettings({
    modules: { protection: { enabled: false, cooldownHours: 5, supportPhone: '01700000000' } },
  });
  assert.equal(o.enabled, false);
  assert.equal(o.cooldownHours, 5);
  assert.equal(o.supportPhone, '01700000000');
  assert.equal(o.numberValidation, true); // untouched keys keep defaults
  // malformed stored data never throws / never produces NaN hours
  assert.equal(prot.getProtectionSettings({ modules: { protection: { cooldownHours: 'x' } } }).cooldownHours, 3);
  assert.equal(prot.getProtectionSettings(null).enabled, true);
});

test('6a protection: evaluateProtection verdicts', () => {
  const base = prot.getProtectionSettings({});
  // disabled master switch → everything passes
  assert.equal(prot.evaluateProtection({
    protection: { ...base, enabled: false }, phone: 'bad', ip: '1.2.3.4', hasRecentOrder: true,
  }), null);
  // blocked IP → 403 BLOCKED_IP with popup payload
  const ipHit = prot.evaluateProtection({
    protection: { ...base, blockedIps: '1.2.3.4\n5.6.7.8', supportPhone: '01700000000' },
    phone: '01712345678', ip: '5.6.7.8', hasRecentOrder: false,
  });
  assert.equal(ipHit.status, 403);
  assert.equal(ipHit.errorCode, 'BLOCKED_IP');
  assert.equal(ipHit.supportPhone, '01700000000');
  assert.ok(ipHit.error.includes('অর্ডার')); // built-in Bangla popup message
  // invalid phone → 400 plain error
  const badPhone = prot.evaluateProtection({
    protection: base, phone: '12345', ip: null, hasRecentOrder: false,
  });
  assert.equal(badPhone.status, 400);
  assert.ok(badPhone.error.includes('মোবাইল নম্বর'));
  // number validation off → bad phone passes (when no other check hits)
  assert.equal(prot.evaluateProtection({
    protection: { ...base, numberValidation: false }, phone: '12345', ip: null, hasRecentOrder: false,
  }), null);
  // cooldown hit → 429 COOLDOWN; owner popup text wins over the default
  const cool = prot.evaluateProtection({
    protection: { ...base, popupMessage: 'কাস্টম বার্তা' },
    phone: '01712345678', ip: null, hasRecentOrder: true,
  });
  assert.equal(cool.status, 429);
  assert.equal(cool.errorCode, 'COOLDOWN');
  assert.equal(cool.error, 'কাস্টম বার্তা');
  // clean order → null
  assert.equal(prot.evaluateProtection({
    protection: base, phone: '01712345678', ip: '9.9.9.9', hasRecentOrder: false,
  }), null);
});

/* ---------- per-tenant cooldown (store level) ---------- */

test('6a cooldown: same phone blocked per-tenant only, never across shops', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const phone = '01712345678';
  await store.createOrder({
    userId: a.id, pageId: null, productId: null, customerName: 'ক', phone,
    address: 'ঢাকা', quantity: 1, total: 100,
  });
  const since3h = new Date(Date.now() - 3 * HOUR).toISOString();
  // tenant A: recent order found inside the window
  assert.ok(await store.findRecentOrderByPhoneForUser(a.id, phone, since3h));
  // tenant B: SAME phone — no order at B's shop, must NOT be blocked
  assert.equal(await store.findRecentOrderByPhoneForUser(b.id, phone, since3h), null);
  // after B takes an order from that phone, B's own lookup hits
  await store.createOrder({
    userId: b.id, pageId: null, productId: null, customerName: 'ক', phone,
    address: 'ঢাকা', quantity: 1, total: 100,
  });
  assert.ok(await store.findRecentOrderByPhoneForUser(b.id, phone, since3h));
  // window in the future → nothing is "recent"
  const future = new Date(Date.now() + HOUR).toISOString();
  assert.equal(await store.findRecentOrderByPhoneForUser(a.id, phone, future), null);
  // a different phone at A is unaffected
  assert.equal(await store.findRecentOrderByPhoneForUser(a.id, '01812345678', since3h), null);
});

/* ---------- duplicate / fraud chip logic ---------- */

test('6a chip: ≥2 orders from same phone in 24h or blocked-list phone is flagged', () => {
  const now = Date.now();
  const mk = (phone, ageH) => ({
    phone, createdAt: new Date(now - ageH * HOUR).toISOString(),
  });
  // two orders, same phone, within 24h → flagged
  let warn = prot.fraudWarnPhones([mk('01711111111', 1), mk('01711111111', 5)], '', now);
  assert.ok(warn.has('01711111111'));
  // single order → not flagged
  warn = prot.fraudWarnPhones([mk('01711111111', 1)], '', now);
  assert.equal(warn.size, 0);
  // two orders but both older than 24h → not flagged
  warn = prot.fraudWarnPhones([mk('01711111111', 30), mk('01711111111', 40)], '', now);
  assert.equal(warn.size, 0);
  // blocked-list phone flagged even with a single order (warning only)
  warn = prot.fraudWarnPhones([mk('01722222222', 2)], '01722222222', now);
  assert.ok(warn.has('01722222222'));
  // different phones, one order each → nothing flagged
  warn = prot.fraudWarnPhones([mk('01711111111', 1), mk('01733333333', 1)], '', now);
  assert.equal(warn.size, 0);
});

/* ---------- courier: config + payloads ---------- */

const ORDER = {
  id: 'order-1', userId: 'u1', customerName: 'রহিম', phone: '01712345678',
  address: 'মিরপুর, ঢাকা', quantity: 2, total: 2500,
  items: [{ productId: 'p1', name: 'ডেমো প্রোডাক্ট', price: 1250, quantity: 2 }],
};
const CREDS = {
  steadfastApiKey: 'AK', steadfastSecret: 'SK',
  pathaoClientId: 'CID', pathaoSecret: 'CS', pathaoStoreId: '777',
  pathaoDefaultCityId: '1', pathaoDefaultZoneId: '2', pathaoDefaultAreaId: '3',
  note: 'সাবধানে নিন',
};

test('6a courier: courierConfigured matrix', () => {
  assert.ok(courier.courierConfigured(CREDS, 'steadfast'));
  assert.ok(courier.courierConfigured(CREDS, 'pathao'));
  assert.ok(!courier.courierConfigured({ ...CREDS, steadfastSecret: '' }, 'steadfast'));
  assert.ok(!courier.courierConfigured({ ...CREDS, pathaoStoreId: '' }, 'pathao'));
  assert.ok(!courier.courierConfigured(null, 'steadfast'));
  assert.equal(courier.defaultCourierProvider(CREDS), 'steadfast');
  assert.equal(courier.defaultCourierProvider({ pathaoClientId: 'x', pathaoSecret: 'y', pathaoStoreId: '1' }), 'pathao');
});

test('6a courier: payload builders carry the SaaS order shape', () => {
  const sf = courier.buildSteadfastPayload(ORDER);
  assert.equal(sf.invoice, 'order-1');
  assert.equal(sf.recipient_name, 'রহিম');
  assert.equal(sf.recipient_phone, '01712345678');
  assert.equal(sf.cod_amount, 2500);
  assert.equal(sf.note, 'ডেমো প্রোডাক্ট');
  const pa = courier.buildPathaoPayload(ORDER, CREDS);
  assert.equal(pa.store_id, 777);
  assert.equal(pa.merchant_order_id, 'order-1');
  assert.equal(pa.recipient_city, 1);
  assert.equal(pa.recipient_zone, 2);
  assert.equal(pa.recipient_area, 3);
  assert.equal(pa.delivery_type, 48);
  assert.equal(pa.item_type, 2);
  assert.equal(pa.item_quantity, 2);
  assert.equal(pa.amount_to_collect, 2500);
});

/* ---------- courier: send + write-back with stubbed fetch ---------- */

function stubFetch(handler) {
  const orig = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url: String(url), opts });
    return handler(String(url), opts);
  };
  return { calls, restore: () => { globalThis.fetch = orig; } };
}
const jsonRes = (obj, status = 200) => ({
  ok: status >= 200 && status < 300, status,
  text: async () => JSON.stringify(obj),
});

test('6a courier: Steadfast send writes consignment back onto the tenant order', async () => {
  const user = await makeUser();
  const order = await store.createOrder({
    userId: user.id, pageId: null, productId: null, customerName: 'রহিম',
    phone: '01712345678', address: 'ঢাকা', quantity: 1, total: 900,
    items: [{ productId: 'p', name: 'প্রোডাক্ট', price: 900, quantity: 1 }],
  });
  const stub = stubFetch(async (url, opts) => {
    assert.ok(url.endsWith('/create_order'));
    assert.equal(opts.headers['Api-Key'], 'AK');
    return jsonRes({ consignment: { consignment_id: 'SF-12345' } });
  });
  try {
    const res = await courier.sendOrderToCourier(order, 'steadfast', CREDS);
    assert.equal(res.ok, true);
    assert.equal(res.consignmentId, 'SF-12345');
  } finally { stub.restore(); }
  const saved = await store.getOrderByIdForUser(order.id, user.id);
  assert.equal(saved.courierStatus, 'sent');
  assert.equal(saved.courierProvider, 'steadfast');
  assert.equal(saved.courierConsignmentId, 'SF-12345');
  assert.equal(saved.courierError, null);
  // tenant isolation: another user cannot see/patch this order
  const other = await makeUser();
  assert.equal(await store.getOrderByIdForUser(order.id, other.id), null);
});

test('6a courier: Pathao token → order flow with stubbed fetch', async () => {
  const user = await makeUser();
  const order = await store.createOrder({
    userId: user.id, pageId: null, productId: null, customerName: 'করিম',
    phone: '01812345678', address: 'চট্টগ্রাম', quantity: 1, total: 700,
  });
  const stub = stubFetch(async (url, opts) => {
    if (url.endsWith('/issue-token')) {
      const body = JSON.parse(opts.body);
      assert.equal(body.client_id, 'CID');
      return jsonRes({ access_token: 'tok-abc' });
    }
    if (url.endsWith('/orders')) {
      assert.equal(opts.headers.Authorization, 'Bearer tok-abc');
      const body = JSON.parse(opts.body);
      assert.equal(body.store_id, 777);
      assert.equal(body.merchant_order_id, order.id);
      return jsonRes({ data: { consignment_id: 'PA-987' } });
    }
    throw new Error(`unexpected fetch ${url}`);
  });
  try {
    const res = await courier.sendOrderToCourier(order, 'pathao', CREDS);
    assert.equal(res.ok, true);
    assert.equal(res.consignmentId, 'PA-987');
  } finally { stub.restore(); }
  const saved = await store.getOrderByIdForUser(order.id, user.id);
  assert.equal(saved.courierStatus, 'sent');
  assert.equal(saved.courierConsignmentId, 'PA-987');
});

test('6a courier: unconfigured tenant gets a clear Bangla error, written back as failed', async () => {
  const user = await makeUser();
  const order = await store.createOrder({
    userId: user.id, pageId: null, productId: null, customerName: 'জামাল',
    phone: '01612345678', address: 'খুলনা', quantity: 1, total: 300,
  });
  // Phase 23: not enabled at all → "চালু করা নেই" guidance.
  const res = await courier.sendOrderToCourier(order, 'steadfast', {});
  assert.equal(res.ok, false);
  assert.ok(res.error.includes('Steadfast চালু করা নেই'));
  const saved = await store.getOrderByIdForUser(order.id, user.id);
  assert.equal(saved.courierStatus, 'failed');
  assert.ok(saved.courierError.includes('চালু করা নেই'));
  // Enabled but credentials missing → setup-incomplete guidance.
  const res2 = await courier.sendOrderToCourier(order, 'steadfast', {
    enabledProviders: { steadfast: true },
  });
  assert.equal(res2.ok, false);
  assert.ok(res2.error.includes('Steadfast সেটআপ সম্পূর্ণ নয়'));
});

test('6a courier: provider API failure is written back with its message', async () => {
  const user = await makeUser();
  const order = await store.createOrder({
    userId: user.id, pageId: null, productId: null, customerName: 'রফিক',
    phone: '01512345678', address: 'রাজশাহী', quantity: 1, total: 450,
  });
  const stub = stubFetch(async () => jsonRes({ message: 'Invalid API key' }, 401));
  try {
    const res = await courier.sendOrderToCourier(order, 'steadfast', CREDS);
    assert.equal(res.ok, false);
    assert.ok(res.error.includes('Invalid API key'));
  } finally { stub.restore(); }
  const saved = await store.getOrderByIdForUser(order.id, user.id);
  assert.equal(saved.courierStatus, 'failed');
  assert.ok(saved.courierError.includes('Invalid API key'));
});

/* ---------- CSV export + invoice ---------- */

test('6a export: CSV headers, rows, escaping; invoice totals', () => {
  const o = {
    id: 'ord-9', createdAt: '2026-12-10T05:00:00.000Z', customerName: 'রহিম',
    phone: '01712345678', address: 'বাড়ি ৫, রোড ২, ঢাকা', quantity: 2, total: 2500,
    status: 'confirmed', courierProvider: 'steadfast', courierConsignmentId: 'SF-1',
    items: [{ productId: 'p', name: 'প্রোডাক্ট', price: 1250, quantity: 2 }],
    subtotal: 2500, deliveryCharge: 0,
  };
  const csv = ordersToCsv([o]);
  const lines = csv.split('\n');
  assert.ok(lines[0].startsWith('Order ID,Date,Customer'));
  assert.ok(csv.includes('রহিম'));
  assert.ok(csv.includes('"বাড়ি ৫, রোড ২, ঢাকা"')); // comma → quoted
  assert.ok(csv.includes('প্রসেসিং')); // legacy confirmed → canonical label
  assert.ok(csv.includes('SF-1'));
  const t = invoiceTotals(o);
  assert.equal(t.subtotal, 2500);
  assert.equal(t.deliveryCharge, 0);
  assert.equal(t.total, 2500);
  assert.equal(t.lines[0].name, 'প্রোডাক্ট');
  // legacy order without items: a single synthesised line that adds up
  const legacy = { quantity: 2, total: 1000, status: 'pending' };
  const lt = invoiceTotals(legacy);
  assert.equal(lt.lines.length, 1);
  assert.equal(lt.lines[0].price, 500);
  assert.equal(lt.subtotal, 1000);
  assert.equal(invoiceLines(legacy)[0].quantity, 2);
});
