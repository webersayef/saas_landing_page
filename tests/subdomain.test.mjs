import { test } from 'node:test';
import assert from 'node:assert/strict';

const {
  shopSlugFromHost, isLocalHost, rootDomainFromEnv, RESERVED_SUBDOMAINS,
} = await import('../lib/subdomain.js');

const ROOT = 'funnelbd.com';

test('shop subdomain resolves to its slug', () => {
  assert.equal(shopSlugFromHost('demo-shop.funnelbd.com', ROOT), 'demo-shop');
  assert.equal(shopSlugFromHost('amar-dokan.funnelbd.com', ROOT), 'amar-dokan');
  // Port + case are normalised away.
  assert.equal(shopSlugFromHost('Demo-Shop.FunnelBD.com:443', ROOT), 'demo-shop');
});

test('root domain and www are not shops', () => {
  assert.equal(shopSlugFromHost('funnelbd.com', ROOT), null);
  assert.equal(shopSlugFromHost('www.funnelbd.com', ROOT), null);
});

test('reserved subdomains are not shops', () => {
  for (const name of ['www', 'app', 'api', 'admin', 'super', 'mail', 'support',
    'help', 'blog', 'dashboard', 'login', 'register', 'static', 'cdn', 'dev',
    'staging', 'test']) {
    assert.ok(RESERVED_SUBDOMAINS.has(name), `${name} reserved`);
    assert.equal(shopSlugFromHost(`${name}.funnelbd.com`, ROOT), null, name);
  }
});

test('localhost and foreign hosts are not shops', () => {
  assert.equal(shopSlugFromHost('localhost:3000', ROOT), null);
  assert.equal(shopSlugFromHost('demo-shop.localhost:3000', ROOT), null);
  assert.equal(shopSlugFromHost('127.0.0.1:3000', ROOT), null);
  assert.equal(shopSlugFromHost('saas-landing-page-rose-nu.vercel.app', ROOT), null);
  assert.ok(isLocalHost('localhost:3000'));
  assert.ok(!isLocalHost('demo-shop.funnelbd.com'));
});

test('malformed subdomains are not shops', () => {
  assert.equal(shopSlugFromHost('a.b.funnelbd.com', ROOT), null); // multi-level
  assert.equal(shopSlugFromHost('-bad-.funnelbd.com', ROOT), null);
  assert.equal(shopSlugFromHost('bad_slug.funnelbd.com', ROOT), null);
  assert.equal(shopSlugFromHost('', ROOT), null);
  assert.equal(shopSlugFromHost(null, ROOT), null);
});

test('root domain comes from NEXT_PUBLIC_ROOT_DOMAIN with a default', () => {
  assert.equal(rootDomainFromEnv({}), 'funnelbd.com');
  assert.equal(rootDomainFromEnv({ NEXT_PUBLIC_ROOT_DOMAIN: 'Example.COM ' }), 'example.com');
  assert.equal(shopSlugFromHost('shop.example.com', 'example.com'), 'shop');
});
