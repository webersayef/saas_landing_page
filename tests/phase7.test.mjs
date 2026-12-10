// Phase 7 tests — custom domains: hostname validation/normalisation,
// DNS instructions + verdict, the DNS check with a STUBBED resolver
// (no real DNS), the Vercel attach with a STUBBED fetch (no real API
// calls), and the store-level attach/uniqueness/isolation flow on the
// JSON backend with a throwaway store.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = path.join(os.tmpdir(), `landing-saas-7-${process.pid}.json`);
process.env.SAAS_STORE_PATH = tmp;
process.env.SESSION_SECRET = 'phase7-test-secret';

const store = await import('../lib/store.js');
const { hashPassword } = await import('../lib/passwords.js');
const cd = await import('../lib/custom-domain.js');
const dc = await import('../lib/domain-check.js');

before(() => { try { fs.unlinkSync(tmp); } catch {} store.resetStoreCache(); });
after(() => { try { fs.unlinkSync(tmp); } catch {} });

/* ---------- hostname validation / normalisation ---------- */

test('7: valid hostnames normalise (case, spaces, trailing dot)', () => {
  assert.deepEqual(cd.normalizeHostname('yourshop.com'), { ok: true, hostname: 'yourshop.com' });
  assert.deepEqual(cd.normalizeHostname('  YourShop.COM '), { ok: true, hostname: 'yourshop.com' });
  assert.deepEqual(cd.normalizeHostname('yourshop.com.'), { ok: true, hostname: 'yourshop.com' });
  // www and other subdomains are kept exactly as entered.
  assert.deepEqual(cd.normalizeHostname('www.yourshop.com'), { ok: true, hostname: 'www.yourshop.com' });
  assert.deepEqual(cd.normalizeHostname('shop.example.com.bd'), { ok: true, hostname: 'shop.example.com.bd' });
});

test('7: URLs, paths, ports and junk are rejected', () => {
  for (const bad of ['http://yourshop.com', 'https://yourshop.com', 'yourshop.com/page',
    'yourshop.com:8080', 'your shop.com', 'your_shop.com', '', '   ', 'shop',
    '-bad.com', 'bad-.com', 'a..com', 'exa mple.com', 'shop.c', 'shop.123']) {
    const r = cd.normalizeHostname(bad);
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.ok(r.error, 'Bangla error message present');
  }
});

test('7: platform hosts, localhost and IPs are rejected as custom domains', () => {
  for (const bad of ['funnelbd.com', 'www.funnelbd.com', 'my-shop.funnelbd.com',
    'localhost', 'foo.localhost', '127.0.0.1', '192.168.0.10']) {
    assert.equal(cd.normalizeHostname(bad).ok, false, bad);
  }
});

/* ---------- DNS instructions ---------- */

test('7: DNS instructions — apex gets A, www/subdomain gets CNAME', () => {
  const apex = cd.dnsInstructionsFor('yourshop.com');
  assert.equal(apex.kind, 'apex');
  assert.deepEqual(apex.records[0], {
    type: 'A', name: '@', value: '216.198.79.1', note: 'মূল ডোমেইনের জন্য',
  });
  assert.equal(apex.records[1].type, 'CNAME');
  assert.equal(apex.records[1].value, 'cname.vercel-dns.com');

  const www = cd.dnsInstructionsFor('www.yourshop.com');
  assert.equal(www.kind, 'www');
  assert.deepEqual(www.records, [
    { type: 'CNAME', name: 'www', value: 'cname.vercel-dns.com', note: 'www.yourshop.com-এর জন্য' },
  ]);

  const sub = cd.dnsInstructionsFor('shop.example.com');
  assert.equal(sub.kind, 'subdomain');
  assert.equal(sub.records[0].name, 'shop');
  assert.equal(sub.records[0].type, 'CNAME');
});

/* ---------- DNS verdict + stubbed check ---------- */

test('7: pointsToVercel verdict', () => {
  assert.equal(cd.pointsToVercel({ aRecords: ['216.198.79.1'] }), true);
  assert.equal(cd.pointsToVercel({ aRecords: ['76.76.21.21'] }), false);
  assert.equal(cd.pointsToVercel({ cnameRecords: ['cname.vercel-dns.com'] }), true);
  assert.equal(cd.pointsToVercel({ cnameRecords: ['abc.vercel-dns-017.com.'] }), true);
  assert.equal(cd.pointsToVercel({ cnameRecords: ['other.host.com'] }), false);
  assert.equal(cd.pointsToVercel({}), false);
});

test('7: checkDomainDns with a stubbed resolver (no real DNS)', async () => {
  const resolver = {
    async resolve4(host) {
      if (host === 'good.com') return ['216.198.79.1'];
      if (host === 'elsewhere.com') return ['203.0.113.9'];
      throw Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' });
    },
    async resolveCname(host) {
      if (host === 'www.good.com') return ['cname.vercel-dns.com'];
      if (host === 'shop.good.com') return ['xyz.vercel-dns-017.com'];
      return [];
    },
  };
  assert.equal((await dc.checkDomainDns('good.com', resolver)).ok, true);
  assert.equal((await dc.checkDomainDns('elsewhere.com', resolver)).ok, false);
  // NXDOMAIN is a calm "not yet", not a throw.
  assert.equal((await dc.checkDomainDns('missing.com', resolver)).ok, false);
  assert.equal((await dc.checkDomainDns('www.good.com', resolver)).ok, true);
  assert.equal((await dc.checkDomainDns('shop.good.com', resolver)).ok, true);
});

/* ---------- Vercel attach (stubbed fetch) ---------- */

test('7: Vercel attach — skipped without token, posts with token', async () => {
  assert.deepEqual(await dc.attachDomainToVercel('yourshop.com', {}), { skipped: true });

  const calls = [];
  const okFetch = async (url, opts) => {
    calls.push({ url, opts });
    return { ok: true, status: 201, json: async () => ({}) };
  };
  const env = { VERCEL_API_TOKEN: 'tok', VERCEL_PROJECT_ID: 'prj_123', VERCEL_TEAM_ID: 'team_9' };
  assert.deepEqual(await dc.attachDomainToVercel('yourshop.com', env, okFetch), { ok: true });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/v10\/projects\/prj_123\/domains\?teamId=team_9$/);
  assert.equal(calls[0].opts.headers.Authorization, 'Bearer tok');
  assert.deepEqual(JSON.parse(calls[0].opts.body), { name: 'yourshop.com' });

  const errFetch = async () => ({
    ok: false, status: 400, json: async () => ({ error: { code: 'bad', message: 'nope' } }),
  });
  const bad = await dc.attachDomainToVercel('yourshop.com', env, errFetch);
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'nope');
  // A throwing fetch is reported, never thrown.
  const throwFetch = async () => { throw new Error('network down'); };
  assert.equal((await dc.attachDomainToVercel('yourshop.com', env, throwFetch)).ok, false);
});

/* ---------- middleware candidate gate ---------- */

test('7: middleware only looks up plausible custom hosts', () => {
  assert.equal(cd.isCustomDomainCandidate('yourshop.com'), true);
  assert.equal(cd.isCustomDomainCandidate('www.yourshop.com'), true);
  assert.equal(cd.isCustomDomainCandidate('shop.example.com'), true);
  // Phase 3 / platform / local / deployment hosts are never candidates.
  assert.equal(cd.isCustomDomainCandidate('funnelbd.com'), false);
  assert.equal(cd.isCustomDomainCandidate('demo-shop.funnelbd.com'), false);
  assert.equal(cd.isCustomDomainCandidate('www.funnelbd.com'), false);
  assert.equal(cd.isCustomDomainCandidate('localhost:3000'), false);
  assert.equal(cd.isCustomDomainCandidate('saas-landing-page-rose-nu.vercel.app'), false);
  assert.equal(cd.isCustomDomainCandidate('not a host'), false);
  assert.equal(cd.isCustomDomainCandidate(''), false);
});

/* ---------- store flow: attach, uniqueness, isolation ---------- */

let seq = 0;
async function makeUser() {
  seq += 1;
  return await store.createUser({
    name: `U${seq}`, email: `u${seq}@7.dev`, shopName: `Shop ${seq}`,
    passwordHash: hashPassword('secret1'),
  });
}
async function makePage(user, slug) {
  return await store.createPage({
    userId: user.id, title: user.shopName, slug,
    templateId: 'classic-sales', productId: null, sections: [],
  });
}
// Mirrors the /api/me/domains attach logic (route handlers are not
// unit-tested in this project; the smoke test exercises them live).
async function attach(page, userId, hostname) {
  const conflict = await store.getPageByCustomDomain(hostname);
  if (conflict && conflict.id !== page.id) return { conflict };
  const updated = await store.updatePageForUser(page.id, userId, {
    customDomain: {
      hostname, status: 'pending',
      addedAt: new Date().toISOString(), lastCheckedAt: null,
    },
  });
  return { updated };
}

test('7: attach → lookup → uniqueness across tenants → detach', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const pageA = await makePage(a, 'dom-a');
  const pageB = await makePage(b, 'dom-b');
  assert.equal(pageA.customDomain, null);

  const { updated } = await attach(pageA, a.id, 'testshop.example.com');
  assert.equal(updated.customDomain.hostname, 'testshop.example.com');
  assert.equal(updated.customDomain.status, 'pending');

  const found = await store.getPageByCustomDomain('testshop.example.com');
  assert.equal(found.id, pageA.id);
  assert.equal(found.userId, a.id);

  // The same domain cannot attach to another tenant's page — nor to a
  // second page of the same tenant.
  assert.ok((await attach(pageB, b.id, 'testshop.example.com')).conflict);
  const pageA2 = await makePage(a, 'dom-a2');
  assert.ok((await attach(pageA2, a.id, 'testshop.example.com')).conflict);

  // Tenant isolation: B cannot flip or clear A's domain.
  assert.equal(await store.updatePageForUser(pageA.id, b.id, { customDomain: null }), null);
  assert.equal((await store.getPageByCustomDomain('testshop.example.com')).id, pageA.id);

  // Verify flip + detach by the owner.
  const flipped = await store.updatePageForUser(pageA.id, a.id, {
    customDomain: { ...updated.customDomain, status: 'active', lastCheckedAt: new Date().toISOString() },
  });
  assert.equal(flipped.customDomain.status, 'active');
  await store.updatePageForUser(pageA.id, a.id, { customDomain: null });
  assert.equal(await store.getPageByCustomDomain('testshop.example.com'), null);
  assert.equal((await store.getPageByIdForUser(pageA.id, a.id)).customDomain, null);
});
