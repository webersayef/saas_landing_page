// Phase 5 — Super Admin expansion: pricing config in the store,
// settings semantics, billing on changed prices, registration switch.
// JSON backend mode (throwaway file store), like tests/saas.test.mjs.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = path.join(os.tmpdir(), `landing-saas-settings-test-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SESSION_SECRET = 'test-secret';
// Phase 15: pin the production default (email verification OFF) so
// this suite is deterministic regardless of the ambient environment.
delete process.env.REQUIRE_EMAIL_VERIFICATION;

const store = await import('../lib/store.js');
const plans = await import('../lib/plans.js');
const settings = await import('../lib/settings.js');
const { runBillingCycle } = await import('../lib/billing.js');
const { registerWithVerification } = await import('../lib/auth-flow.js');
const { hashPassword } = await import('../lib/passwords.js');
const { buildSections } = await import('../lib/templates.js');

const DAY = 86400000;
const DEFAULTS = { p1: 299, p2: 500, p3: 750, p4: 1000, unlimited: 1500 };

before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });

/* fallback: nothing stored → plans.js defaults everywhere */
test('pricing falls back to defaults when nothing is stored', async () => {
  assert.equal(await store.getSiteSettings(), null);
  const s = await settings.getSettings();
  assert.deepEqual(s.pricing, plans.DEFAULT_PRICING);
  assert.equal(s.pricingUpdatedAt, null);
  assert.equal(s.registrationOpen, true);
  assert.equal(s.announcement, '');
  assert.equal(s.supportPhone, '');
  const eff = await settings.getEffectivePricing();
  assert.equal(plans.priceWithPricing(eff, 1), 299);
  assert.equal(plans.priceWithPricing(eff, 2), 500);
  assert.equal(plans.priceWithPricing(eff, 5), 1500);
  // Legacy default-only API untouched.
  assert.equal(plans.priceForPageCount(2), 500);
});

/* read/write + effective price follows the stored config */
test('pricing config save → read-back, effective price changes', async () => {
  const r = await settings.savePricing({ p1: 350, p2: 600, p3: 850, p4: 1200, unlimited: 1800 });
  assert.equal(r.ok, true);
  const eff = await settings.getEffectivePricing();
  assert.equal(plans.priceWithPricing(eff, 1), 350);
  assert.equal(plans.priceWithPricing(eff, 2), 600);
  assert.equal(plans.priceWithPricing(eff, 4), 1200);
  assert.equal(plans.priceWithPricing(eff, 9), 1800);
  const s = await settings.getSettings();
  assert.ok(s.pricingUpdatedAt); // "সর্বশেষ আপডেট" timestamp recorded
  // Canonical shape is accepted too.
  const r2 = await settings.savePricing({ tiers: { 1: 300, 2: 550, 3: 800, 4: 1100 }, unlimitedPrice: 1600 });
  assert.equal(r2.ok, true);
  assert.equal(plans.priceWithPricing(await settings.getEffectivePricing(), 2), 550);
  // Restore defaults for the following tests.
  assert.equal((await settings.savePricing(DEFAULTS)).ok, true);
  assert.equal(plans.priceWithPricing(await settings.getEffectivePricing(), 2), 500);
});

/* validation rejects bad prices and changes nothing */
test('pricing validation rejects zero / negative / fractional / junk', async () => {
  for (const bad of [
    { ...DEFAULTS, p2: 0 },
    { ...DEFAULTS, p1: -100 },
    { ...DEFAULTS, p3: 750.5 },
    { ...DEFAULTS, unlimited: 'abc' },
    { p1: 299 }, // missing packs
    {},
    null,
  ]) {
    const v = plans.validatePricing(bad);
    assert.equal(v.ok, false, JSON.stringify(bad));
    assert.ok(typeof v.error === 'string' && v.error.length > 0);
    const r = await settings.savePricing(bad);
    assert.equal(r.ok, false);
  }
  // Rejected saves never touched the effective config.
  assert.equal(plans.priceWithPricing(await settings.getEffectivePricing(), 2), 500);
});

/* partial/corrupt stored config merges over defaults per-key */
test('mergePricing fills gaps from defaults', () => {
  const merged = plans.mergePricing({ tiers: { 2: 999 }, unlimitedPrice: -5 });
  assert.equal(merged.tiers[1], 299);
  assert.equal(merged.tiers[2], 999);
  assert.equal(merged.tiers[3], 750);
  assert.equal(merged.unlimitedPrice, 1500);
  assert.deepEqual(plans.mergePricing(null), plans.DEFAULT_PRICING);
});

/* billing charges the CHANGED price, not the default */
test('billing cycle deducts the super-admin price', async () => {
  assert.equal((await settings.savePricing({ ...DEFAULTS, p2: 600 })).ok, true);
  const u = await store.createUser({
    name: 'দাম টেস্ট', email: 'price@test.dev', shopName: 'দাম শপ',
    passwordHash: hashPassword('secret123'),
  });
  await store.creditWallet(u.id, 5000, 'deposit', 'test seed');
  await store.updateUser(u.id, {
    paidThrough: new Date(Date.now() - DAY).toISOString(), // due yesterday
    billingWarnFor: null, billingFailFor: null,
  });
  const product = await store.createProduct({ userId: u.id, name: 'প্রোডাক্ট', price: 500, imageUrl: '' });
  for (const slug of ['price-shop-1', 'price-shop-2']) {
    await store.createPage({
      userId: u.id, title: 'দাম শপ', slug, templateId: 'classic-sales',
      productId: product.id, sections: buildSections('classic-sales', product),
    });
  }
  const summary = await runBillingCycle(null, new Date());
  assert.ok(summary.deducted.some((d) => d.userId === u.id && d.amount === 600));
  assert.equal((await store.getUserById(u.id)).walletBalance, 4400);
  assert.ok((await store.listLedgerByUser(u.id))
    .some((e) => e.type === 'subscription' && e.amount === -600));
  // Restore default prices.
  assert.equal((await settings.savePricing(DEFAULTS)).ok, true);
});

/* site settings round-trip (support contacts + announcement) */
test('site settings save + read-back', async () => {
  const r = await settings.saveSiteSettings({
    supportPhone: '01700000000', supportWhatsApp: '8801700000000',
    announcement: 'ঈদ অফার চলছে!',
  });
  assert.equal(r.ok, true);
  const s = await settings.getSettings();
  assert.equal(s.supportPhone, '01700000000');
  assert.equal(s.supportWhatsApp, '8801700000000');
  assert.equal(s.announcement, 'ঈদ অফার চলছে!');
  assert.ok(s.updatedAt);
  await settings.saveSiteSettings({ supportPhone: '', supportWhatsApp: '', announcement: '' });
  assert.equal((await settings.getSettings()).announcement, '');
});

/* registration switch: closed rejects, open works again */
test('registration closed → register rejected with Bangla error, no user created', async () => {
  await settings.saveSiteSettings({ registrationOpen: false });
  assert.equal(await settings.isRegistrationOpen(), false);
  const res = await registerWithVerification({
    name: 'নতুন ইউজার', email: 'closed@test.dev', password: 'password123', confirmPassword: 'password123', whatsapp: '01712345678',
  });
  assert.equal(res.status, 403);
  assert.equal(res.body.registrationClosed, true);
  assert.ok(res.body.error.includes('বন্ধ'));
  assert.equal(await store.getUserByEmail('closed@test.dev'), null);
  // Re-open: the same signup goes through. Phase 15 default (email
  // verification OFF): active account immediately, session user set.
  await settings.saveSiteSettings({ registrationOpen: true });
  const ok = await registerWithVerification({
    name: 'নতুন ইউজার', email: 'closed@test.dev', password: 'password123', confirmPassword: 'password123', whatsapp: '01712345678',
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.needsVerification, undefined);
  assert.ok(ok.user);
  assert.equal((await store.getUserByEmail('closed@test.dev')).status, 'active');
});
