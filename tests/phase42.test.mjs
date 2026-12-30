// Phase 42 — packages (page + order limits), manual payment flow,
// counted-order rule, grandfathering, auth next/autofill.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = path.join(os.tmpdir(), `landing-saas-phase42-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SESSION_SECRET = 'phase42-secret';
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const store = await import('../lib/store.js');
const settings = await import('../lib/settings.js');
const pkgs = await import('../lib/packages.js');
const sub = await import('../lib/subscription.js');
const { safeNext } = await import('../lib/safe-next.js');
const { hashPassword } = await import('../lib/passwords.js');
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });

test('default packages: 3 tabs × 4 boxes, owner prices', () => {
  const list = pkgs.effectivePackages(null);
  assert.equal(list.length, 12);
  const byId = Object.fromEntries(list.map((p) => [p.id, p]));
  assert.deepEqual([byId['p1-500'].orderLimit, byId['p1-500'].price], [500, pkgs.TEMP_TEST_PACKAGE_PRICE || 299]); // Phase 75 temp ৳20
  assert.deepEqual([byId['p1-700'].orderLimit, byId['p1-700'].price], [700, 399]);
  assert.deepEqual([byId['p1-unlimited'].orderLimit, byId['p1-unlimited'].price], [null, 999]);
  assert.deepEqual([byId['p2-1000'].price, byId['p2-1500'].price, byId['p2-2000'].price], [499, 649, 799]);
  assert.deepEqual([byId['p3-1500'].price, byId['p3-3000'].price, byId['p3-unlimited'].price], [749, 1199, 1999]);
  assert.ok(list.every((p) => p.features.some((f) => f.includes('ফেক অর্ডার সমাধান'))));
  assert.equal(pkgs.cleanPackages([{ id: 'x', pages: 9, price: 1, orderLimit: 1 }]), null);
  assert.equal(pkgs.cleanPaymentNumbers(null).bKash, '01741783703');
});

test('effective plan: explicit, grandfather, no trial, none', () => {
  const list = pkgs.effectivePackages(null);
  const future = new Date(Date.now() + 86400000).toISOString();
  const past = new Date(Date.now() - 86400000).toISOString();
  const explicit = pkgs.effectivePlan(
    { modules: { subscription: { packageId: 'p2-1500', name: 'x', pages: 2, orderLimit: 1500, price: 649 } }, paidThrough: past },
    list, 2);
  assert.equal(explicit.pages, 2);
  const legacy = { modules: {}, paidThrough: past, createdAt: '2026-12-01T00:00:00+06:00' };
  assert.equal(pkgs.effectivePlan(legacy, list, 2).pages, 2);
  assert.equal(pkgs.effectivePlan(legacy, list, 5).pages, 5);
  // Phase 49: NO free trial — paidThrough alone grants no plan.
  assert.equal(pkgs.effectivePlan({ modules: {}, paidThrough: future }, list, 0), null);
  const trial = { modules: {}, paidThrough: future, createdAt: new Date().toISOString() };
  assert.equal(pkgs.effectivePlan(trial, list, 1), null);
  assert.equal(pkgs.pageLimitState(null, 0).allowed, false);
  assert.equal(pkgs.effectivePlan({ ...trial, paidThrough: past }, list, 1), null);
  assert.equal(pkgs.effectivePlan({ modules: {}, paidThrough: past }, list, 0), null);
  assert.equal(pkgs.pageLimitState(explicit, 2).allowed, false);
  assert.equal(pkgs.pageLimitState(explicit, 1).allowed, true);
});

test('counted usage: shipped/delivered/completed/courier, cancel keeps count, Phase44 warning zone', () => {
  const now = new Date();
  const iso = now.toISOString();
  const user = { modules: { countedOrders: { o4: iso } } };
  const orders = [
    { id: 'o1', status: 'pending', createdAt: iso },
    { id: 'o2', status: 'processing', createdAt: iso },
    { id: 'o3', status: 'shipped', createdAt: iso },
    { id: 'o4', status: 'cancelled', createdAt: iso }, // counted before cancel
    { id: 'o5', status: 'pending', courierStatus: 'sent', createdAt: iso },
    { id: 'o6', status: 'completed', createdAt: '2020-01-01T00:00:00Z' },
  ];
  const usage = pkgs.orderUsage(user, orders, { orderLimit: 3 }, now);
  assert.equal(usage.used, 3);
  assert.equal(usage.over, true);
  assert.equal(pkgs.orderUsage(user, orders.slice(0, 4), { orderLimit: 3 }, now).warning, true); // Phase 44: limit-50 zone
  assert.equal(pkgs.orderUsage(user, orders, { orderLimit: null }, now).unlimited, true);
});

test('manual payment → approve activates plan + extends; reject + double-approve blocked', async () => {
  const user = await store.createUser({
    name: 'টেস্ট', email: 'p42@example.com', shopName: 'টেস্ট শপ',
    passwordHash: hashPassword('password123'),
  });
  const bad = await sub.submitPlanPayment(user, { packageId: 'nope', method: 'bKash', trxId: 'ABC12345' });
  assert.equal(bad.ok, false);
  const r = await sub.submitPlanPayment(user, { packageId: 'p2-1500', method: 'Rocket', trxId: 'trx98765' });
  assert.equal(r.ok, true);
  assert.equal(r.payment.price, 649);
  const beforePaid = new Date(user.paidThrough).getTime();
  const approved = await sub.approvePlanPayment(r.payment.id);
  assert.equal(approved.status, 'approved');
  assert.equal(await sub.approvePlanPayment(r.payment.id), null);
  const fresh = await store.getUserById(user.id);
  assert.equal(fresh.modules.subscription.packageId, 'p2-1500');
  assert.equal(fresh.modules.subscription.pages, 2);
  assert.ok(new Date(fresh.paidThrough).getTime() >= beforePaid + 29 * 86400000);
  assert.equal(fresh.walletBalance, user.walletBalance); // credit+debit net zero
  const r2 = await sub.submitPlanPayment(fresh, { packageId: 'p1-500', method: 'Nagad', trxId: 'ZZZ111222' });
  assert.equal((await sub.rejectPlanPayment(r2.payment.id)).status, 'rejected');
  // counted marking is once-only
  assert.equal(await sub.markOrderCounted(user.id, 'order-1'), true);
  assert.equal(await sub.markOrderCounted(user.id, 'order-1'), false);
});

test('super admin package save + payment numbers round-trip', async () => {
  const list = pkgs.effectivePackages(null).map((p) =>
    (p.id === 'p1-500' ? { ...p, price: 319 } : p));
  assert.equal((await settings.savePackages(list)).ok, true);
  assert.equal((await settings.getSettings()).packages.find((p) => p.id === 'p1-500').price, pkgs.TEMP_TEST_PACKAGE_PRICE || 319); // temp override wins
  assert.equal((await settings.savePaymentNumbers({ bKash: '01711111111', Nagad: '', Rocket: '01822222222' })).ok, true);
  const s = await settings.getSettings();
  assert.equal(s.paymentNumbers.bKash, '01711111111');
  assert.equal(s.paymentNumbers.Nagad, '');
  await settings.savePackages(pkgs.DEFAULT_PACKAGES);
  await settings.savePaymentNumbers(pkgs.DEFAULT_PAYMENT_NUMBERS);
});

test('wiring: homepage tabs/eyebrow, page-limit gate, courier count, auth next + autofill', () => {
  const home = read('app/page.js') + read('components/HomePage.js') + read('lib/home-i18n.js');
  assert.ok(home.includes('সুপার ফাস্ট ল্যান্ডিং পেজ'));
  assert.ok(home.includes('<PricingPackages'));
  assert.ok(home.includes('loggedIn={!!tenant}'));
  const comp = read('components/PricingPackages.js');
  assert.ok(comp.includes('এই প্যাকেজটা নিতে চাই'));
  assert.ok(comp.includes('/register?next='));
  assert.ok(comp.includes('/dashboard/wallet?package='));
  const route = read('app/api/me/[resource]/route.js');
  assert.ok(route.includes("PAGE_LIMIT") && route.includes("NO_PLAN"));
  assert.ok(route.includes('maybeMarkCountedForStatus'));
  assert.ok(route.includes("resource === 'package-payment'"));
  assert.ok(read('lib/courier.js').includes('markOrderCounted(order.userId, id)'));
  const auth = read('components/AuthForm.js');
  assert.ok(auth.includes('autoComplete="username email"'));
  assert.ok(auth.includes("autoComplete={isRegister ? 'new-password' : 'current-password'}"));
  assert.ok(auth.includes('router.push(next)'));
  assert.equal(safeNext('/dashboard/wallet?package=p1-500#packages'),
    '/dashboard/wallet?package=p1-500#packages');
  assert.equal(safeNext('//evil.example'), '/dashboard');
  assert.equal(safeNext('https://evil.example'), '/dashboard');
  const superPage = read('app/super/page.js');
  assert.ok(superPage.includes('প্যাকেজ (হোমপেজের বক্সগুলো)'));
  assert.ok(superPage.includes('প্যাকেজ পেমেন্ট'));
  assert.ok(read('app/dashboard/wallet/page.js').includes('আপনার প্যাকেজ'));
});
