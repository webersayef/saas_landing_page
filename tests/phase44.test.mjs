// Phase 44: register fields (no shop name, confirm + WhatsApp),
// trusted-device login OTP, order-limit grace/warning/block.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const tmp = path.join(os.tmpdir(), `landing-saas-p44-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SESSION_SECRET = 'test-secret';
process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
process.env.RESEND_API_KEY = 'test-key';
globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
const store = await import('../lib/store.js');
const flow = await import('../lib/auth-flow.js');
const td = await import('../lib/trusted-device.js');
const pkg = await import('../lib/packages.js');
before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });
const reg = (email) => ({ name: 'পূর্ণ নাম', email, password: 'password123', confirmPassword: 'password123', whatsapp: '+8801712345678' });
async function codeFor(email, kind) {
  const mails = (await store.listOutbox()).filter((m) => m.kind === kind && m.to === email);
  return /(\d{6})/.exec(mails[mails.length - 1].body)[1];
}

test('register: whatsapp stored normalized, no shop name needed', async () => {
  const r = await flow.registerWithVerification(reg('p44a@test.dev'));
  assert.equal(r.body.needsVerification, true);
  const u = await store.getUserByEmail('p44a@test.dev');
  assert.equal(u.modules.whatsapp, '01712345678');
  assert.equal(u.shopName, '');
  const v = await flow.verifyEmailCode({ email: 'p44a@test.dev', code: await codeFor('p44a@test.dev', 'verify') });
  assert.ok(v.user, 'verify returns user for session+trusted cookie');
});

test('login OTP: untrusted needs code, trusted cookie skips, wrong IP does not', async () => {
  const email = 'p44a@test.dev';
  const l1 = await flow.loginWithPassword({ email, password: 'password123', ip: '1.2.3.4' });
  assert.equal(l1.body.needsLoginOtp, true);
  assert.equal(l1.user, undefined);
  const code = await codeFor(email, 'login-otp');
  const u = await store.getUserByEmail(email);
  assert.notEqual(u.modules.loginOtp.hash, code);
  assert.equal((await flow.verifyLoginOtp({ email, code: '000000' === code ? '111111' : '000000' })).status, 400);
  const ok = await flow.verifyLoginOtp({ email, code });
  assert.ok(ok.user);
  const cookie = td.createTrustedToken(ok.user.id, '1.2.3.4');
  const l2 = await flow.loginWithPassword({ email, password: 'password123', ip: '1.2.3.4', trustedCookie: cookie });
  assert.ok(l2.user, 'same device+IP skips OTP');
  const l3 = await flow.loginWithPassword({ email, password: 'password123', ip: '9.9.9.9', trustedCookie: cookie });
  assert.equal(l3.body.needsLoginOtp, true, 'different IP needs OTP');
  assert.equal(td.isTrustedDevice(cookie, ok.user.id, '1.2.3.4', Date.now() + 31 * 86400000), false, 'expires after 30d');
});

test('OTP off without Resend: nobody locked out', async () => {
  delete process.env.RESEND_API_KEY;
  try {
    assert.equal(flow.otpEnabled(), false);
    const r = await flow.registerWithVerification(reg('p44b@test.dev'));
    assert.ok(r.user, 'active immediately');
    const l = await flow.loginWithPassword({ email: 'p44b@test.dev', password: 'password123' });
    assert.ok(l.user);
  } finally { process.env.RESEND_API_KEY = 'test-key'; }
});

test('order usage: warning 450, grace to 550, blocked at 550 (limit 500)', () => {
  const plan = { orderLimit: 500 };
  const mk = (n) => Array.from({ length: n }, (_, i) => ({
    id: `o${i}`, status: 'shipped', createdAt: new Date().toISOString(),
  }));
  const at = (n) => pkg.orderUsage({ modules: {} }, mk(n), plan);
  assert.equal(at(449).warning, false);
  assert.equal(at(450).warning, true);
  assert.equal(at(500).over, true); assert.equal(at(500).blocked, false);
  assert.equal(at(549).blocked, false);
  assert.equal(at(550).blocked, true);
  assert.equal(at(550).hardLimit, 550);
  assert.equal(pkg.orderUsage({ modules: {} }, mk(9999), { orderLimit: null }).blocked, false);
});

test('TEMP override: first package backend limit 5, warning 4, blocked 6; display 500', () => {
  assert.equal(pkg.TEMP_FIRST_PACKAGE_ORDER_LIMIT, 5);
  assert.equal(pkg.DEFAULT_PACKAGES[0].orderLimit, 500); // pricing display unchanged
  const user = { createdAt: new Date().toISOString(), paidThrough: new Date(Date.now() + 86400000).toISOString(), modules: { subscription: { packageId: 'p1-500', name: 'x', pages: 1, orderLimit: 500, price: 299 } } };
  const plan = pkg.effectivePlan(user, null, 0);
  assert.equal(plan.packageId, 'p1-500'); assert.equal(plan.orderLimit, 5);
  const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, status: 'shipped', createdAt: new Date().toISOString() }));
  const at = (n) => pkg.orderUsage({ modules: {} }, mk(n), plan);
  assert.equal(at(3).warning, false);
  assert.equal(at(4).warning, true);
  assert.equal(at(5).over, true); assert.equal(at(5).blocked, false);
  assert.equal(at(6).blocked, true); assert.equal(at(6).hardLimit, 6);
});
