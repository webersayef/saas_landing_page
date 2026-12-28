// Phase 21 — owner organisation request:
// 1. Landing Pages tabs: পেজসমূহ / স্টাইল / ডোমেইন কানেক্ট.
// 2. Site title + favicon in main Settings (modules.site, no SQL),
//    applied to storefront <title> + favicon.
// 3. Subdomain clarity: English-slug suggestion + warning, copy
//    buttons; /s/ keeps working as silent backup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getSiteSettings, cleanSiteSettings, isSafeFaviconUrl,
  storefrontTitle, storefrontMetadata,
} from '../lib/site-settings.js';
import {
  isAsciiSlug, subdomainHost, subdomainUrl, customerLink,
  previewSlug, suggestEnglishSlug,
} from '../lib/page-links.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('site settings: defaults, whitelist clean, unsafe favicon dropped', () => {
  assert.deepEqual(getSiteSettings(null), { title: '', faviconUrl: '' });
  assert.deepEqual(getSiteSettings({ modules: {} }), { title: '', faviconUrl: '' });
  const user = { modules: { site: { title: ' আমার শপ ', faviconUrl: 'https://x.supabase.co/f.png' } } };
  assert.deepEqual(getSiteSettings(user), { title: 'আমার শপ', faviconUrl: 'https://x.supabase.co/f.png' });

  // Partial update keeps the untouched key; empty favicon clears.
  const prev = { title: 'আগের', faviconUrl: '/api/media/u/f.png' };
  assert.deepEqual(cleanSiteSettings({ title: 'নতুন' }, prev),
    { title: 'নতুন', faviconUrl: '/api/media/u/f.png' });
  assert.deepEqual(cleanSiteSettings({ faviconUrl: '' }, prev),
    { title: 'আগের', faviconUrl: '' });
  // Unsafe schemes never replace a good favicon.
  assert.deepEqual(cleanSiteSettings({ faviconUrl: 'javascript:alert(1)' }, prev), prev);
  assert.equal(isSafeFaviconUrl('data:image/png;base64,xx'), false);
  assert.equal(isSafeFaviconUrl('/api/media/../secret'), false);
  assert.equal(isSafeFaviconUrl('/api/media/user-1/logo.png'), true);
  // Title is length-capped.
  assert.equal(cleanSiteSettings({ title: 'x'.repeat(300) }, prev).title.length, 120);
});

test('storefront metadata: site title wins, favicon icons emitted', () => {
  const page = { title: 'পেজের টাইটেল', slug: 'hijab' };
  const owner = { modules: { site: { title: 'সাইট টাইটেল', faviconUrl: 'https://cdn.example.com/f.png' } } };
  assert.equal(storefrontTitle(page, owner), 'সাইট টাইটেল');
  assert.equal(storefrontTitle(page, { modules: {} }), 'পেজের টাইটেল');
  const meta = storefrontMetadata(page, owner);
  assert.equal(meta.title, 'সাইট টাইটেল');
  assert.equal(meta.icons.icon, 'https://cdn.example.com/f.png');
  // No favicon set → no icons key (platform default untouched).
  assert.equal('icons' in storefrontMetadata(page, { modules: {} }), false);
  assert.equal(storefrontMetadata(null, owner).title, 'পেজ পাওয়া যায়নি');

  const storefront = read('app/s/[slug]/page.js');
  assert.ok(storefront.includes('storefrontMetadata'), 'landing page metadata wired');
  const thanks = read('app/s/[slug]/thank-you/page.js');
  assert.ok(thanks.includes('storefrontMetadata'), 'thank-you metadata wired');
});

test('page links: subdomain + custom domain are the customer links', () => {
  assert.equal(isAsciiSlug('hijab'), true);
  assert.equal(isAsciiSlug('সালাত-হিজাব'), false);
  assert.equal(subdomainHost('hijab'), 'hijab.funnelbd.com');
  assert.equal(subdomainUrl('hijab'), 'https://hijab.funnelbd.com');
  assert.equal(customerLink({ slug: 'hijab' }), 'https://hijab.funnelbd.com');
  assert.equal(
    customerLink({ slug: 'hijab', customDomain: { hostname: 'hijabshop.com', status: 'active' } }),
    'https://hijabshop.com');
  // Pending custom domain does not hijack the link yet.
  assert.equal(
    customerLink({ slug: 'hijab', customDomain: { hostname: 'hijabshop.com', status: 'pending' } }),
    'https://hijab.funnelbd.com');
  assert.equal(previewSlug('আমার শপ', ''), 'আমার-শপ');
  assert.equal(previewSlug('আমার শপ', 'my-shop'), 'my-shop');
  assert.equal(suggestEnglishSlug('Salat Hijab অফার'), 'salat-hijab');
  assert.equal(suggestEnglishSlug('সালাত হিজাব'), '');
});

test('page list actions + settings screen (Phase 29 restructure)', () => {
  const page = read('app/dashboard/pages/page.js');
  for (const label of ['এডিট করুন', 'ডুপ্লিকেট', 'মুছুন', 'সেটিংস']) {
    assert.ok(page.includes(label), `row action ${label}`);
  }
  assert.ok(page.includes('target="_blank"'), 'editor opens in a new tab');
  assert.ok(page.includes('gear-btn'), 'settings gear icon beside delete (Phase 29b)');
  assert.ok(!page.includes('lp-tabs'), 'style/domain tabs gone from list');
  assert.ok(!page.includes('href={`/s/${p.slug}`}'), 'row link is not /s/ anymore');
  // Domain + subdomain moved to the per-page settings screen.
  const settings = read('app/dashboard/pages/[id]/settings/page.js');
  assert.ok(settings.includes('DomainCard'), 'domain card in settings');
  assert.ok(settings.includes('ফ্রি সাবডোমেইন লিংক'), 'free subdomain card in settings');
  assert.ok(settings.includes('ব্যাকআপ হিসেবে কাজ করবে'), '/s/ backup note kept');
  // Editor is design-only: no domain/product/delivery cards.
  const editor = read('app/dashboard/pages/[id]/edit/page.js');
  assert.ok(!editor.includes('DomainCard'), 'editor has no domain card');
  assert.ok(editor.includes("from '@/components/PageDesignCard'"), 'editor keeps design card');
  // Phase 51: no pages submenu — nav goes straight to the list,
  // new-page button lives on the main screen.
  const nav = read('components/DashboardNav.js');
  assert.ok(!nav.includes('/dashboard/pages/new'), 'no nav new page link');
  assert.ok(page.includes('/dashboard/pages/new'), 'main screen new page button');
  assert.ok(!nav.includes('/dashboard/pages?tab=domain'), 'nav domain tab gone');
});

test('settings: site title + favicon fields, API whitelist, no SQL', () => {
  const settings = read('app/dashboard/settings/page.js');
  assert.ok(settings.includes('সাইটের টাইটেল'), 'site title field');
  assert.ok(settings.includes('ফেভিকন'), 'favicon field');
  assert.ok(settings.includes('MediaPicker'), 'favicon via media picker');
  assert.ok(settings.includes('modules: { site:'), 'saves into modules.site');
  const api = read('app/api/me/[resource]/route.js');
  assert.ok(api.includes('cleanSiteSettings'), 'API whitelists modules.site');
  // Storage is the existing modules jsonb — setup SQL untouched.
  const sql = read('supabase-saas-setup.sql');
  assert.ok(!sql.includes('site_title') && !sql.includes('favicon'), 'no new SQL columns');
});

test('new page: English slug suggestion + Bangla-slug warning', () => {
  const page = read('app/dashboard/pages/new/page.js');
  assert.ok(page.includes('suggestEnglishSlug'), 'english suggestion');
  assert.ok(page.includes('সাজেশন বসান'), 'one-tap suggestion');
  assert.ok(page.includes('xn--'), 'punycode warning explained');
  assert.ok(page.includes('hijab.funnelbd.com'), 'beautiful-subdomain example');
  assert.ok(page.includes('slug-ok') && page.includes('slug-bad'), 'preview states');
});
