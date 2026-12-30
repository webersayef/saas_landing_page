// Phase 76 — owner phone-check fixes: hero/header/buttons, template
// cards + static thumbs, package hover, auth/SEO/favicon, wallet split.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const demo = await import('../lib/demo-templates.js');
const { HOME_COPY } = await import('../lib/home-i18n.js');

test('hero: price highlight, 3 buttons incl packages, both languages', () => {
  const home = read('components/HomePage.js');
  assert.ok(home.includes('hero-price'));
  assert.ok(home.includes('href="#pricing">{t.hero.cta3}'));
  assert.equal(HOME_COPY.bn.hero.cta3, 'প্যাকেজগুলো দেখুন');
  assert.ok(HOME_COPY.en.hero.cta3);
  const css = read('app/globals.css');
  assert.ok(css.includes('.mkt-hero-btns{flex-wrap:nowrap}'));
  assert.ok(css.includes('.cta-short{display:inline}')); // mobile header fits
});

test('templates: brand heading split, preview+import, static thumbs', () => {
  assert.equal(HOME_COPY.bn.templates.h2a, 'রেডি ডিজাইন');
  const home = read('components/HomePage.js');
  assert.ok(home.includes('tpl-h2-brand') && home.includes('tpl-import-btn'));
  assert.ok(demo.defaultDemoTemplates()[0].photoUrl.startsWith('/api/img/template-thumbs/'));
  // stored old API thumb rewrites to static; custom photo untouched
  assert.equal(demo.cleanDemoTemplates([{ templateId: 'tpl-honey', photoUrl: '/api/img/template-thumbs/tpl-honey.jpg?v=4' }])[0].photoUrl,
    '/api/img/template-thumbs/tpl-honey.jpg?v=5');
  assert.equal(demo.cleanDemoTemplates([{ templateId: 'tpl-honey', photoUrl: 'https://x.test/a.jpg' }])[0].photoUrl,
    'https://x.test/a.jpg');
  for (const id of demo.DEMO_TEMPLATE_IDS) {
    assert.ok(fs.existsSync(new URL(`../public/template-thumbs/${id}.jpg`, import.meta.url)), id);
  }
});

test('package hover/touch colorful homepage + dashboard', () => {
  assert.ok(read('app/globals.css').includes('.mkt .pkg-card:hover .pkg-cta,.mkt .pkg-card:active .pkg-cta'));
  assert.ok(read('app/dashboard/dashboard.css').includes('.dash-shell .pkg-card:hover .pkg-cta, .dash-shell .pkg-card:active .pkg-cta'));
});

test('wallet has no packages; package page has subscription + packages', () => {
  const comp = read('components/WalletPackage.js');
  assert.ok(comp.includes("{isPackage && ("));
  assert.ok(comp.includes('বর্তমান সাবস্ক্রিপশন'));
  assert.ok(read('app/dashboard/wallet/page.js').includes('mode="wallet"'));
  assert.ok(read('app/dashboard/package/page.js').includes('mode="package"'));
  assert.ok(read('components/DashboardNav.js').includes("href: '/dashboard/package'"));
  assert.ok(!read('components/PricingPackages.js').includes('/dashboard/wallet'));
});

test('SEO + favicon + no old purple on brand surfaces', () => {
  const layout = read('app/layout.js');
  assert.ok(layout.includes('metadataBase') && layout.includes('/api/img/brand/og.png'));
  assert.ok(layout.includes('/api/img/brand/favicon.png?v=2'));
  assert.ok(read('app/sitemap.js').includes('funnelbd.com'));
  assert.ok(read('app/robots.js').includes('/dashboard'));
  assert.ok(fs.existsSync(new URL('../public/brand/og.png', import.meta.url)));
  for (const f of ['app/globals.css', 'app/dashboard/dashboard.css', 'lib/email-templates.js']) {
    assert.ok(!/#7c3aed|#c026d3|#6d28d9/i.test(read(f)), f);
  }
  assert.ok(read('app/globals.css').includes('.auth-brand { background: radial-gradient'));
});

test('FAQ numbered-circle accordion, neon lime', () => {
  const home = read('components/HomePage.js');
  assert.ok(home.includes('faq-num') && home.includes('faq-chev'));
  const css = read('app/globals.css');
  assert.ok(css.includes('.faq details[open] .faq-num{background:var(--grad)'));
});
