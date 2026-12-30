import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import logos from '../lib/logo-data.js';

test('phase43 favicon/app icon only, text logo kept', () => {
  for (const k of ['brand/icon.png', 'brand/icon-192.png', 'brand/apple-icon.png', 'brand/favicon.png']) {
    assert.ok(logos[k] && logos[k].length > 1000, k);
    assert.equal(Buffer.from(logos[k], 'base64').subarray(1, 4).toString(), 'PNG');
  }
  assert.ok(!Object.keys(logos).some((k) => k.includes('logo-')), 'no wordmark packed');
  const page = fs.readFileSync('app/page.js', 'utf8') + fs.readFileSync('components/HomePage.js', 'utf8');
  assert.ok(!page.includes('/api/img/brand/'), 'no logo image on homepage');
  assert.ok(page.includes('mkt-logo-badge') && page.includes('Funnel') && page.includes('logo-bd'), 'text logo kept');
  const nav = fs.readFileSync('components/DashboardNav.js', 'utf8');
  assert.ok(!nav.includes('/api/img/brand/') && nav.includes('sb-brand-name'), 'dashboard text logo');
  const layout = fs.readFileSync('app/layout.js', 'utf8');
  assert.ok(layout.includes('/api/img/brand/favicon.png?v=2'));
  assert.ok(layout.includes('/api/img/brand/apple-icon.png?v=2'));
  const manifest = fs.readFileSync('public/manifest.webmanifest', 'utf8');
  assert.ok(manifest.includes('/api/img/brand/icon-192.png'));
});
