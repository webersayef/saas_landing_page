// Phase 8 — Multi-admin: named super-admin accounts, role presets,
// per-action permission enforcement, login throttling, activity log.
// JSON backend mode (throwaway file store), like tests/settings.test.mjs.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = path.join(os.tmpdir(), `landing-saas-phase8-test-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SESSION_SECRET = 'test-secret';
process.env.SUPER_ADMIN_PASSWORD = 'master-secret-123';

const store = await import('../lib/store.js');
const admins = await import('../lib/admins.js');
const auth = await import('../lib/auth.js');

before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });

/* role presets + permission sanitizing */
test('role presets resolve; admins permission is in NO preset', () => {
  assert.deepEqual(admins.resolvePermissions('accountant'), ['overview', 'deposits', 'billing']);
  assert.deepEqual(admins.resolvePermissions('support'), ['overview', 'usersView', 'domains']);
  assert.ok(admins.resolvePermissions('full').includes('pricing'));
  for (const role of admins.ROLE_KEYS) {
    assert.ok(!admins.resolvePermissions(role).includes('admins'), `preset ${role} must not include admins`);
  }
  // Explicit list wins over the preset, unknown keys are dropped.
  assert.deepEqual(admins.resolvePermissions('full', ['deposits', 'bogus', 'deposits']), ['deposits']);
  assert.deepEqual(admins.sanitizePermissions('nope'), []);
  assert.equal(admins.roleLabel('accountant'), 'হিসাবরক্ষক');
});

/* create + validation */
test('createAdminAccount validates and rejects duplicates', async () => {
  const bad1 = await admins.createAdminAccount({ name: 'X', email: 'not-an-email', password: 'password123', role: 'support' });
  assert.equal(bad1.status, 400);
  const bad2 = await admins.createAdminAccount({ name: 'X', email: 'a@b.co', password: 'short', role: 'support' });
  assert.equal(bad2.status, 400);
  const ok = await admins.createAdminAccount({
    name: 'রফিক হিসাব', email: 'Rafiq@Test.dev', password: 'rafiq-pass-1', role: 'accountant',
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.admin.email, 'rafiq@test.dev'); // normalized lowercase
  assert.deepEqual(ok.admin.permissions, ['overview', 'deposits', 'billing']);
  assert.equal(ok.admin.status, 'active');
  assert.ok(!('passwordHash' in admins.publicAdmin(ok.admin)));
  const dup = await admins.createAdminAccount({ name: 'Y', email: 'rafiq@test.dev', password: 'password123', role: 'support' });
  assert.equal(dup.status, 409);
});

/* admin login: success, lastLoginAt, wrong password */
test('admin login works and records lastLoginAt', async () => {
  const r = await admins.superLogin({ email: 'rafiq@test.dev', password: 'rafiq-pass-1' });
  assert.equal(r.status, 200);
  assert.equal(r.session.kind, 'admin');
  assert.equal(r.session.admin.email, 'rafiq@test.dev');
  assert.ok(r.session.admin.lastLoginAt);
  const wrong = await admins.superLogin({ email: 'rafiq@test.dev', password: 'nope-nope' });
  assert.equal(wrong.status, 401);
  const unknown = await admins.superLogin({ email: 'ghost@test.dev', password: 'whatever1' });
  assert.equal(unknown.status, 401);
});

/* master login unchanged */
test('master password login still works (and only without an email)', async () => {
  const ok = await admins.superLogin({ password: 'master-secret-123' });
  assert.equal(ok.status, 200);
  assert.equal(ok.session.kind, 'master');
  const bad = await admins.superLogin({ password: 'wrong' });
  assert.equal(bad.status, 401);
});

/* permission enforcement composition used by the action route */
test('permission map: deposits-only admin cannot save pricing', () => {
  const depAdmin = { kind: 'admin', permissions: ['deposits'] };
  assert.equal(admins.hasPermission(depAdmin, admins.permissionForAction('approveDeposit')), true);
  assert.equal(admins.hasPermission(depAdmin, admins.permissionForAction('savePricing')), false);
  assert.equal(admins.hasPermission(depAdmin, admins.permissionForAction('createAdmin')), false);
  const support = { kind: 'admin', permissions: admins.resolvePermissions('support') };
  // Support sees the user list but may NOT extend/suspend (view-only-ish).
  assert.equal(admins.hasPermission(support, 'usersView'), true);
  assert.equal(admins.hasPermission(support, admins.permissionForAction('extendUser')), false);
  const master = { kind: 'master', permissions: [...admins.ALL_PERMISSIONS] };
  for (const a of Object.keys(admins.ACTION_PERMISSIONS)) {
    assert.equal(admins.hasPermission(master, admins.permissionForAction(a)), true, a);
  }
  assert.equal(admins.permissionForAction('nonsense'), null);
});

/* tokens: admin token parses as a session, master parser rejects it */
test('admin + master super tokens', async () => {
  const all = await store.listAdmins();
  const rafiq = all.find((x) => x.email === 'rafiq@test.dev');
  const tok = auth.createAdminSuperToken(rafiq.id);
  const parsed = auth.parseSuperSession(tok);
  assert.equal(parsed.uid, `admin:${rafiq.id}`);
  // The legacy master-only parser must NOT accept an admin token.
  assert.equal(auth.parseSuperToken(tok), null);
  const mtok = auth.createSuperToken();
  assert.equal(auth.parseSuperSession(mtok).uid, 'super');
  assert.equal(auth.parseSuperToken(mtok).uid, 'super');
  assert.equal(auth.parseSuperSession('garbage'), null);
});

/* throttling: 5 wrong passwords lock the admin for 10 minutes */
test('admin login throttling locks after 5 failures', async () => {
  const c = await admins.createAdminAccount({
    name: 'লক টেস্ট', email: 'lock@test.dev', password: 'lock-pass-1', role: 'support',
  });
  assert.equal(c.status, 200);
  for (let i = 0; i < 5; i++) {
    const r = await admins.superLogin({ email: 'lock@test.dev', password: 'wrong-pass' });
    assert.equal(r.status, 401);
  }
  // Even the CORRECT password is refused while locked.
  const locked = await admins.superLogin({ email: 'lock@test.dev', password: 'lock-pass-1' });
  assert.equal(locked.status, 403);
  assert.equal(locked.body.locked, true);
  // A master password reset clears the lock.
  const rr = await admins.resetAdminPassword(c.admin.id, 'new-lock-pass-1');
  assert.equal(rr.status, 200);
  const ok = await admins.superLogin({ email: 'lock@test.dev', password: 'new-lock-pass-1' });
  assert.equal(ok.status, 200);
});

/* disable → login rejected; role/permission updates take effect */
test('disable blocks login; update applies role preset or explicit permissions', async () => {
  const c = await admins.createAdminAccount({
    name: 'সাপোর্ট রিনা', email: 'rina@test.dev', password: 'rina-pass-1', role: 'support',
  });
  assert.equal(c.status, 200);
  const dis = await admins.setAdminStatus(c.admin.id, true);
  assert.equal(dis.status, 200);
  assert.equal(dis.admin.status, 'disabled');
  const blocked = await admins.superLogin({ email: 'rina@test.dev', password: 'rina-pass-1' });
  assert.equal(blocked.status, 401); // generic — disabled is not revealed
  await admins.setAdminStatus(c.admin.id, false);
  // Role change without explicit permissions re-applies the preset.
  const up1 = await admins.updateAdminAccount(c.admin.id, { role: 'accountant' });
  assert.deepEqual(up1.admin.permissions, ['overview', 'deposits', 'billing']);
  // Explicit permissions win over the role.
  const up2 = await admins.updateAdminAccount(c.admin.id, { role: 'custom', permissions: ['pricing'] });
  assert.deepEqual(up2.admin.permissions, ['pricing']);
  const login = await admins.superLogin({ email: 'rina@test.dev', password: 'rina-pass-1' });
  assert.equal(login.status, 200);
  assert.deepEqual(login.session.admin.permissions, ['pricing']);
});

/* activity log: record + list, newest first */
test('activity log records master and admin actions', async () => {
  const masterSession = { kind: 'master', adminId: null, name: 'মাস্টার অ্যাডমিন' };
  await admins.recordActivity(masterSession, 'createAdmin', 'নতুন অ্যাডমিন — টেস্ট');
  const all = await store.listAdmins();
  const rafiq = all.find((x) => x.email === 'rafiq@test.dev');
  await admins.recordActivity(
    { kind: 'admin', adminId: rafiq.id, name: rafiq.name },
    'approveDeposit', 'ডিপোজিট অনুমোদন — কেউ একজন ৳500',
  );
  const log = await store.listAdminActivity(10);
  assert.ok(log.length >= 2);
  assert.equal(log[0].action, 'approveDeposit'); // newest first
  assert.equal(log[0].actorKind, 'admin');
  assert.equal(log[0].actorId, rafiq.id);
  assert.equal(log[1].actorKind, 'master');
  assert.equal(log[1].actorId, null);
});

/* delete removes the account and its login */
test('deleteAdmin removes login ability', async () => {
  const c = await admins.createAdminAccount({
    name: 'মুছুন টেস্ট', email: 'gone@test.dev', password: 'gone-pass-1', role: 'support',
  });
  assert.equal(c.status, 200);
  const del = await admins.removeAdmin(c.admin.id);
  assert.equal(del.status, 200);
  assert.equal(await store.getAdminByEmail('gone@test.dev'), null);
  const login = await admins.superLogin({ email: 'gone@test.dev', password: 'gone-pass-1' });
  assert.equal(login.status, 401);
  const again = await admins.removeAdmin(c.admin.id);
  assert.equal(again.status, 404);
});
