// Phase 75 — forgot password, legal pages editable, WhatsApp support, temp ৳20.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const tmp = path.join(os.tmpdir(), `landing-saas-phase75-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp; delete process.env.SUPABASE_URL; delete process.env.SUPABASE_SERVICE_ROLE_KEY;
const store = await import('../lib/store.js');
const settings = await import('../lib/settings.js');
const pkgs = await import('../lib/packages.js');
const auth = await import('../lib/auth-flow.js');
const legal = await import('../lib/legal-pages.js');
const { hashPassword, verifyPassword } = await import('../lib/passwords.js');
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });

test('temp test price: only p1-500 is ৳20, others unchanged', () => {
  const list = pkgs.effectivePackages(null);
  assert.equal(list.find((p) => p.id === 'p1-500').price, 20);
  assert.equal(list.find((p) => p.id === 'p1-700').price, 399);
  assert.equal(pkgs.DEFAULT_PACKAGES.find((p) => p.id === 'p1-500').price, 299);
});

test('legal pages defaults + Super Admin edit round-trip', async () => {
  assert.ok(legal.effectiveLegalPages(null).terms.body.includes('FunnelBD'));
  const s0 = await settings.getSettings();
  assert.equal(s0.supportWhatsApp, '01741783703');
  await settings.saveSiteSettings({ supportWhatsApp: '01812345678', legalPages: { terms: { title: 'আমার শর্ত', body: 'কাস্টম লেখা' } } });
  const s = await settings.getSettings();
  assert.equal(s.supportWhatsApp, '01812345678');
  assert.equal(s.legalPages.terms.title, 'আমার শর্ত');
  assert.equal(s.legalPages.terms.body, 'কাস্টম লেখা');
  assert.ok(s.legalPages.privacy.body.length > 50);
});

test('forgot password: code resets, wrong code + unknown email safe', async () => {
  const user = await store.createUser({ name: 'রিসেট', email: 'reset75@example.com', passwordHash: hashPassword('oldpassword1') });
  assert.equal((await auth.requestPasswordReset({ email: 'nobody@example.com' })).status, 200);
  assert.equal((await auth.requestPasswordReset({ email: user.email })).status, 200);
  const fresh = await store.getUserById(user.id);
  assert.ok(fresh.modules.passwordReset.hash);
  assert.equal((await auth.resetPasswordWithCode({ email: user.email, code: '000000', password: 'newpassword1', confirmPassword: 'newpassword1' })).status, 400);
  // inject known code hash to complete the flow
  await store.updateUser(user.id, { modules: { ...fresh.modules, passwordReset: { hash: auth.hashVerifyCode('123456'), expiresAt: new Date(Date.now() + 600000).toISOString(), attempts: 0, sentAt: new Date().toISOString() } } });
  assert.equal((await auth.resetPasswordWithCode({ email: user.email, code: '123456', password: 'newpassword1', confirmPassword: 'newpassword1' })).status, 200);
  const after = await store.getUserById(user.id);
  assert.ok(verifyPassword('newpassword1', after.passwordHash));
  assert.equal(after.modules.passwordReset, null);
});

test('wiring: routes, homepage WA + legal links, super editor, title', () => {
  assert.ok(read('app/terms/page.js').includes('terms'));
  assert.ok(read('components/HomePage.js').includes('mkt-wa-float'));
  assert.ok(read('components/HomePage.js').includes('/refund'));
  assert.ok(read('components/AuthForm.js').includes('পাসওয়ার্ড ভুলে গেছেন?'));
  assert.ok(read('app/super/page.js').includes('Terms / Privacy / Refund পেজ'));
  assert.ok(read('app/layout.js').includes('FunnelBD — সুপার ফাস্ট'));
});
