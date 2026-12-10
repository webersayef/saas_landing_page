// Phase 12 — Bangla slug fix. Root cause: Next.js hands dynamic
// route params to the page still PERCENT-ENCODED, while the store
// holds the decoded Unicode slug, so /s/<বাংলা স্লাগ> 404'd.
// Fix: lib/store.js normalizeSlug (decode + lowercase) used by BOTH
// createPage and getPageBySlug, and lib/subdomain.js decodes IDNA
// A-labels ("xn--…") back to the Bangla slug for shop subdomains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { domainToASCII, domainToUnicode } from 'node:url';

const tmp = path.join(os.tmpdir(), `landing-saas-12-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SESSION_SECRET = ['test', 'secret', 'phase12'].join('-');
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const store = await import('../lib/store.js');
const { normalizeSlug } = store;
const { shopSlugFromHost, punycodeDecode } = await import('../lib/subdomain.js');
const { slugify, uniqueSlug } = await import('../lib/templates.js');
const { hashPassword } = await import('../lib/passwords.js');

const BN = 'স্মোক-হিজাব-শপ';
const BN_ENC = encodeURIComponent(BN);

test('normalizeSlug decodes percent-encoded Bangla, passes plain slugs through', () => {
  assert.equal(normalizeSlug(BN_ENC), BN);
  assert.equal(normalizeSlug(BN), BN);
  assert.equal(normalizeSlug('Demo-Shop'), 'demo-shop');
  assert.equal(normalizeSlug('  demo-shop  '), 'demo-shop');
  // Double-encoded input also resolves.
  assert.equal(normalizeSlug(encodeURIComponent(BN_ENC)), BN);
  // A malformed percent sequence must not throw or mangle the string.
  assert.equal(normalizeSlug('100%-shop'), '100%-shop');
  assert.equal(normalizeSlug(''), '');
  assert.equal(normalizeSlug(null), '');
  assert.equal(normalizeSlug(undefined), '');
});

test('slugify keeps Bangla (auto-slug from a Bangla title)', () => {
  assert.equal(slugify('স্মোক হিজাব শপ'), BN);
});

test('a Bangla-slug page resolves by encoded, decoded and double-encoded slug', async () => {
  const user = await store.createUser({
    name: 'বিক্রেতা', email: 'bn@test.dev', shopName: 'হিজাব শপ',
    passwordHash: hashPassword('secret1'),
  });
  const slug = await uniqueSlug('স্মোক হিজাব শপ', async (s) => !!(await store.getPageBySlug(s)));
  assert.equal(slug, BN);
  const page = await store.createPage({
    userId: user.id, title: 'স্মোক হিজাব শপ', slug, templateId: 'classic-sales', sections: [],
  });
  assert.equal(page.slug, BN); // stored in canonical (decoded) form

  // Exactly what Next 15.5 hands the /s/[slug] route: the raw
  // percent-encoded param string.
  const byEncoded = await store.getPageBySlug(BN_ENC);
  assert.ok(byEncoded, 'encoded param resolves');
  assert.equal(byEncoded.id, page.id);
  // The decoded form (JSON API bodies, dashboard data) still resolves.
  assert.equal((await store.getPageBySlug(BN))?.id, page.id);
  // Double-encoded (some proxies/clients) resolves too.
  assert.equal((await store.getPageBySlug(encodeURIComponent(BN_ENC)))?.id, page.id);
  // ASCII behaviour unchanged.
  assert.equal(await store.getPageBySlug('no-such-page'), null);
});

test('createPage canonicalises an encoded slug at storage time', async () => {
  const user = await store.createUser({
    name: 'Seller 2', email: 'bn2@test.dev', shopName: 'Shop 2',
    passwordHash: hashPassword('secret1'),
  });
  const page = await store.createPage({
    userId: user.id, title: 'ঘি শপ', slug: encodeURIComponent('ঘি-শপ'),
    templateId: 'classic-sales', sections: [],
  });
  assert.equal(page.slug, 'ঘি-শপ');
  assert.equal((await store.getPageBySlug('ঘি-শপ'))?.id, page.id);
});

test('punycodeDecode matches Node domainToUnicode on Bangla labels', () => {
  const names = ['স্মোক-হিজাব-শপ', 'হিজাব', 'বাংলা-দোকান', 'আমার-শপ-১', 'মধু-ঘর', 'ঘি-শপ'];
  for (const name of names) {
    const label = domainToASCII(`${name}.funnelbd.com`).split('.')[0];
    assert.ok(label.startsWith('xn--'), label);
    assert.equal(punycodeDecode(label.slice(4)), domainToUnicode(label), name);
    assert.equal(punycodeDecode(label.slice(4)), name);
  }
  assert.equal(punycodeDecode(''), null);
  assert.equal(punycodeDecode('!!!'), null);
  assert.equal(punycodeDecode(null), null);
});

test('shopSlugFromHost resolves a Bangla shop via its punycode host', () => {
  const host = domainToASCII('স্মোক-হিজাব-শপ.funnelbd.com');
  assert.equal(shopSlugFromHost(host, 'funnelbd.com'), BN);
  assert.equal(shopSlugFromHost(`${host}:443`, 'funnelbd.com'), BN);
  // Malformed A-labels and ASCII behaviour are unchanged.
  assert.equal(shopSlugFromHost('xn--!!!.funnelbd.com', 'funnelbd.com'), null);
  assert.equal(shopSlugFromHost('demo-shop.funnelbd.com', 'funnelbd.com'), 'demo-shop');
  assert.equal(shopSlugFromHost('www.funnelbd.com', 'funnelbd.com'), null);
});

test('cleanup', () => {
  fs.rmSync(tmp, { force: true });
});
