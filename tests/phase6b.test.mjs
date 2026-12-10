// Phase 6B tests — incomplete orders: per-tenant capture upsert by
// session, terminal converted/discarded semantics, two-layer
// auto-convert lookups, WhatsApp recovery link building, Telegram
// payload (fetch stubbed, NO real messages), retention cleanup.
// JSON backend, throwaway store.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = path.join(os.tmpdir(), `landing-saas-6b-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SESSION_SECRET = 'test-secret';

const store = await import('../lib/store.js');
const { hashPassword } = await import('../lib/passwords.js');
const inc = await import('../lib/incomplete.js');
const telegram = await import('../lib/telegram.js');

before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });
after(() => { try { fs.unlinkSync(tmp); } catch {} });

let seq = 0;
async function makeUser() {
  seq += 1;
  return await store.createUser({
    name: `U${seq}`, email: `u${seq}@6b.dev`, shopName: `Shop ${seq}`,
    passwordHash: hashPassword('secret1'),
  });
}
async function makePage(user, slug) {
  const product = await store.createProduct({ userId: user.id, name: 'প্রোডাক্ট', price: 500, imageUrl: '' });
  const page = await store.createPage({
    userId: user.id, title: user.shopName, slug,
    templateId: 'classic-sales', productId: product.id, sections: [],
  });
  return { product, page };
}
const capture = (user, page, over = {}) => store.upsertIncompleteLeadForUser({
  userId: user.id, pageId: page.id, pageSlug: page.slug,
  sessionId: 'sess-aaaaaaaa', customerName: 'রহিম', phone: '01712345678',
  address: 'ঢাকা', items: [{ productId: 'p1', name: 'প্রোডাক্ট', price: 500, quantity: 1 }],
  subtotal: 500, ...over,
});

/* ---------- config ---------- */

test('6b config: defaults ON (30s delay, 30d retention), stored overrides + clamps win', () => {
  const d = inc.getIncompleteSettings({});
  assert.equal(d.enabled, true);
  assert.equal(d.captureDelaySeconds, 30);
  assert.equal(d.retentionDays, 30);
  assert.equal(d.telegramAlertNewLead, false);
  assert.equal(d.whatsappTemplate, '');
  const o = inc.getIncompleteSettings({
    modules: { incomplete: { enabled: false, captureDelaySeconds: 45, telegramChatId: '99' } },
  });
  assert.equal(o.enabled, false);
  assert.equal(o.captureDelaySeconds, 45);
  assert.equal(o.telegramChatId, '99');
  assert.equal(o.retentionDays, 30); // untouched keys keep defaults
  // clamps: delay 5–300, retention 1–365; junk falls back, never NaN
  assert.equal(inc.getIncompleteSettings({ modules: { incomplete: { captureDelaySeconds: 1 } } }).captureDelaySeconds, 5);
  assert.equal(inc.getIncompleteSettings({ modules: { incomplete: { captureDelaySeconds: 9999 } } }).captureDelaySeconds, 300);
  assert.equal(inc.getIncompleteSettings({ modules: { incomplete: { retentionDays: 'x' } } }).retentionDays, 30);
  assert.equal(inc.getIncompleteSettings(null).enabled, true);
});

/* ---------- WhatsApp link ---------- */

test('6b whatsapp: default template fallback + placeholder replacement + 880 number', () => {
  assert.equal(inc.effectiveWhatsappTemplate({ whatsappTemplate: '' }), inc.DEFAULT_WHATSAPP_TEMPLATE);
  assert.equal(inc.effectiveWhatsappTemplate({ whatsappTemplate: '  কাস্টম  ' }), '  কাস্টম  ');
  const lead = {
    customerName: 'রহিম', phone: '01712345678', subtotal: 1000,
    items: [{ name: 'মধু ১কেজি', price: 1000, quantity: 1 }],
  };
  const link = inc.buildWhatsappLink(lead, { template: '', site: 'ডেমো শপ' });
  assert.ok(link.startsWith('https://wa.me/8801712345678?text='));
  const msg = decodeURIComponent(link.split('?text=')[1]);
  assert.ok(msg.includes('রহিম'));
  assert.ok(msg.includes('মধু ১কেজি'));
  assert.ok(msg.includes('ডেমো শপ'));
  assert.ok(!msg.includes('{name}'));
  // custom template: {total}/{phone} also replaced
  const custom = inc.buildWhatsappLink(lead, { template: 'হাই {name}, মোট {total} ({phone})', site: 'S' });
  assert.equal(decodeURIComponent(custom.split('?text=')[1]), 'হাই রহিম, মোট 1000 (01712345678)');
  // +880 input folds to the same wa.me number; junk phone → no link
  assert.ok(inc.buildWhatsappLink({ ...lead, phone: '+8801712345678' }, {}).startsWith('https://wa.me/8801712345678'));
  assert.equal(inc.buildWhatsappLink({ ...lead, phone: '' }, {}), '');
  assert.equal(inc.buildWhatsappLink(null, {}), '');
});

/* ---------- capture upsert ---------- */

test('6b upsert: create → refresh same session → one row, created flags right', async () => {
  const u = await makeUser();
  const { page } = await makePage(u, 'shop-6b-a');
  const first = await capture(u, page);
  assert.equal(first.created, true);
  assert.equal(first.lead.status, 'pending');
  const second = await capture(u, page, { customerName: 'রহিম উদ্দিন', address: 'মিরপুর, ঢাকা', subtotal: 1500 });
  assert.equal(second.created, false);
  assert.equal(second.lead.id, first.lead.id);
  assert.equal(second.lead.customerName, 'রহিম উদ্দিন');
  assert.equal(second.lead.address, 'মিরপুর, ঢাকা');
  assert.equal(second.lead.subtotal, 1500);
  assert.equal((await store.listIncompleteLeadsByUser(u.id)).length, 1);
  // a different session is a different lead
  const third = await capture(u, page, { sessionId: 'sess-bbbbbbbb' });
  assert.equal(third.created, true);
  assert.equal((await store.listIncompleteLeadsByUser(u.id)).length, 2);
});

test('6b upsert: converted and discarded leads are terminal (never refreshed/resurrected)', async () => {
  const u = await makeUser();
  const { page } = await makePage(u, 'shop-6b-b');
  const c = await capture(u, page, { sessionId: 'sess-conv0001' });
  await store.updateIncompleteLeadForUser(c.lead.id, u.id, { status: 'converted', convertedOrderId: 'order-x' });
  const again = await capture(u, page, { sessionId: 'sess-conv0001', customerName: 'বদলে গেছে' });
  assert.equal(again.created, false);
  assert.equal(again.skipped, true);
  assert.equal(again.lead.status, 'converted');
  assert.equal(again.lead.customerName, 'রহিম');
  assert.equal(again.lead.convertedOrderId, 'order-x');

  const d = await capture(u, page, { sessionId: 'sess-disc0001' });
  await store.updateIncompleteLeadForUser(d.lead.id, u.id, { status: 'discarded' });
  const againD = await capture(u, page, { sessionId: 'sess-disc0001', customerName: 'বদলে গেছে' });
  assert.equal(againD.skipped, true);
  assert.equal(againD.lead.status, 'discarded');
});

/* ---------- per-tenant isolation ---------- */

test('6b isolation: same session id at another shop is a separate lead; no cross-tenant touch', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const { page: pageA } = await makePage(a, 'shop-6b-iso-a');
  const { page: pageB } = await makePage(b, 'shop-6b-iso-b');
  const la = await capture(a, pageA, { sessionId: 'sess-shared01' });
  const lb = await capture(b, pageB, { sessionId: 'sess-shared01' });
  assert.equal(lb.created, true);
  assert.notEqual(la.lead.id, lb.lead.id);
  assert.equal((await store.listIncompleteLeadsByUser(a.id)).length, 1);
  assert.equal((await store.listIncompleteLeadsByUser(b.id)).length, 1);
  assert.equal((await store.listIncompleteLeadsByUser(b.id))[0].id, lb.lead.id);
  // B cannot patch or delete A's lead
  assert.equal(await store.updateIncompleteLeadForUser(la.lead.id, b.id, { status: 'discarded' }), null);
  assert.equal(await store.deleteIncompleteLeadForUser(la.lead.id, b.id), false);
  assert.equal((await store.getIncompleteLeadBySessionForUser(a.id, 'sess-shared01')).status, 'pending');
  assert.equal(await store.getIncompleteLeadBySessionForUser(b.id, 'sess-nope000'), null);
});

/* ---------- auto-convert lookups (the order route's two layers) ---------- */

test('6b convert: session lookup first, phone fallback finds newest pending only', async () => {
  const u = await makeUser();
  const { page } = await makePage(u, 'shop-6b-conv');
  // layer 1: by session
  const s1 = await capture(u, page, { sessionId: 'sess-layer001' });
  const bySession = await store.getIncompleteLeadBySessionForUser(u.id, 'sess-layer001');
  assert.equal(bySession.id, s1.lead.id);
  await store.updateIncompleteLeadForUser(bySession.id, u.id, { status: 'converted', convertedOrderId: 'ord-1' });
  // layer 2: by phone — two pending leads, newest wins; converted skipped
  const older = await capture(u, page, { sessionId: 'sess-phone001' });
  const newer = await capture(u, page, { sessionId: 'sess-phone002' });
  const byPhone = await store.findIncompleteLeadByPhoneForUser(u.id, '01712345678');
  assert.equal(byPhone.id, newer.lead.id);
  await store.updateIncompleteLeadForUser(newer.lead.id, u.id, { status: 'converted', convertedOrderId: 'ord-2' });
  const nextByPhone = await store.findIncompleteLeadByPhoneForUser(u.id, '01712345678');
  assert.equal(nextByPhone.id, older.lead.id);
  // a DIFFERENT tenant with the same phone/session sees nothing
  const other = await makeUser();
  assert.equal(await store.findIncompleteLeadByPhoneForUser(other.id, '01712345678'), null);
  assert.equal(await store.getIncompleteLeadBySessionForUser(other.id, 'sess-phone001'), null);
});

/* ---------- retention ---------- */

test('6b retention: stale pending deleted; fresh pending + stale converted kept', async () => {
  const u = await makeUser();
  const { page } = await makePage(u, 'shop-6b-ret');
  const stale = await capture(u, page, { sessionId: 'sess-stale001' });
  const staleConv = await capture(u, page, { sessionId: 'sess-stale002' });
  await store.updateIncompleteLeadForUser(staleConv.lead.id, u.id, { status: 'converted', convertedOrderId: 'ord-9' });
  const fresh = await capture(u, page, { sessionId: 'sess-fresh001' });
  // age the two stale leads by rewriting createdAt directly in the file store
  const s = store.loadStore();
  const old = new Date(Date.now() - 40 * 86400e3).toISOString();
  for (const l of s.incompleteLeads) {
    if (l.id === stale.lead.id || l.id === staleConv.lead.id) l.createdAt = old;
  }
  store.saveStore();
  const deleted = await store.deleteStaleIncompleteLeadsForUser(
    u.id, new Date(Date.now() - 30 * 86400e3).toISOString());
  assert.equal(deleted, 1);
  const left = await store.listIncompleteLeadsByUser(u.id);
  assert.deepEqual(left.map((l) => l.id).sort(), [fresh.lead.id, staleConv.lead.id].sort());
});

/* ---------- telegram (stubbed fetch — no real messages) ---------- */

test('6b telegram: payload shape, silent skip when unconfigured, failure never throws', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  process.env.TELEGRAM_API_BASE = 'http://telegram.fake';
  try {
    globalThis.fetch = async (url, opts) => {
      calls.push({ url, body: JSON.parse(opts.body) });
      return { ok: true, status: 200 };
    };
    const ok = await telegram.sendTelegramMessage({ token: 'TOK123', chatId: '555' }, 'নতুন লিড');
    assert.deepEqual(ok, { ok: true });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'http://telegram.fake/botTOK123/sendMessage');
    assert.deepEqual(calls[0].body, { chat_id: '555', text: 'নতুন লিড' });

    // unconfigured → skipped, no fetch at all
    calls.length = 0;
    assert.deepEqual(await telegram.sendTelegramMessage({ token: '', chatId: '' }, 'x'), { ok: false, skipped: true });
    assert.deepEqual(await telegram.sendTelegramMessage({}, 'x'), { ok: false, skipped: true });
    assert.equal(calls.length, 0);

    // HTTP failure and network failure both resolve, never throw
    globalThis.fetch = async () => ({ ok: false, status: 401 });
    assert.deepEqual(await telegram.sendTelegramMessage({ token: 'T', chatId: '1' }, 'x'), { ok: false });
    globalThis.fetch = async () => { throw new Error('down'); };
    assert.deepEqual(await telegram.sendTelegramMessage({ token: 'T', chatId: '1' }, 'x'), { ok: false });
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.TELEGRAM_API_BASE;
  }
});
