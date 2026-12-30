// Phase 17 — owner sidebar (light default + dark token swap),
// professional SVG icons instead of emoji, per-page font and
// order-button style/animation design choices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PAGE_FONTS, BUTTON_STYLES, BUTTON_ANIMATIONS, DEFAULT_PAGE_DESIGN,
  cleanPageDesign, getPageDesign, getPageFont, googleFontsHref,
} from '../lib/page-design.js';
import { cleanDashboardTheme, getDashboardTheme } from '../lib/dashboard-theme.js';
import { buildSections } from '../lib/templates.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;

test('dashboard sidebar carries the owner light tokens + exact dark tokens', () => {
  const css = read('app/dashboard/dashboard.css');
  for (const needle of [
    '--sb-w: 264px', '--sb-w-collapsed: 76px',
    '--sb-bg: #ffffff', '--sb-border: #eef0ea', '--sb-text: #3d4438',
    '--brand-1: #a2f602', '--brand-2: #4caf00', '--page-bg: #f7f8f5',
    // dark: exact owner-supplied values
    '--sb-bg: #07130a', '--sb-text: #c9d4c0', '--sb-label: #67755e',
    '--accent: #a2f602', '--accent-text: #071300', '--dot: #3d5231',
    '.dash-shell.sb-collapsed', '.sb-collapse', '.sb-sub-list',
    '.sb-badge.solid', '.sb-tip', '.sb-overlay',
    '@media (max-width: 900px)', 'prefers-reduced-motion',
  ]) {
    assert.ok(css.includes(needle), `dashboard.css missing ${needle}`);
  }
  // The old black+green shell is gone.
  assert.ok(!css.includes('#141a26'), 'old dark sidebar colour remains');
  assert.ok(!css.includes('--d-accent: #1E7B34'), 'old green accent remains');
});

test('sidebar menu structure: sections, accordion, badges, collapse persistence', () => {
  const nav = read('components/DashboardNav.js');
  for (const needle of [
    'sb-section-label', 'data-accordion', 'sb-sub-link', 'badgeSolid',
    'sb-collapse', 'sb-overlay', 'sb-tip', "localStorage.getItem(COLLAPSE_KEY)",
    "'sb-collapsed'", 'FunnelBD', 'sb-footer', 'LogoutButton',
    'dash-theme-', 'funnelbd:dashboard-theme',
  ]) {
    assert.ok(nav.includes(needle), `DashboardNav missing ${needle}`);
  }
  for (const href of [
    '/dashboard', '/dashboard/orders', '/dashboard/incomplete',
    '/dashboard/blocker', '/dashboard/products', '/dashboard/pages',
    '/dashboard/media', '/dashboard/courier?tab=steadfast',
    '/dashboard/courier?tab=pathao', '/dashboard/courier?tab=redx',
    '/dashboard/marketing?tab=facebook', '/dashboard/marketing?tab=gtm',
    '/dashboard/marketing?tab=tiktok',
    '/dashboard/wallet', '/dashboard/settings',
  ]) {
    assert.ok(nav.includes(`href: '${href}'`), `nav missing ${href}`);
  }
});

test('dashboard theme preference: black default, white switch stored per user', () => {
  assert.equal(cleanDashboardTheme(undefined), 'dark');
  assert.equal(cleanDashboardTheme('dark'), 'dark');
  assert.equal(cleanDashboardTheme('light'), 'light');
  assert.equal(cleanDashboardTheme('blue'), 'dark');
  assert.equal(getDashboardTheme(null), 'dark');
  // A pre-Phase-74 saved theme (white-default era) is ignored once
  // so the black default really activates for everyone.
  assert.equal(getDashboardTheme({ modules: { dashboard: { theme: 'light' } } }), 'dark');
  // A choice made after the switch (themeVersion 2) sticks.
  assert.equal(getDashboardTheme({ modules: { dashboard: { theme: 'light', themeVersion: 2 } } }), 'light');
  assert.equal(getDashboardTheme({ modules: { dashboard: { theme: 'dark', themeVersion: 2 } } }), 'dark');
  const api = read('app/api/me/[resource]/route.js');
  assert.ok(api.includes('cleanDashboardTheme(dash.theme)'), 'settings API must persist theme');
  assert.ok(api.includes('mods.dashboard.themeVersion = DASHBOARD_THEME_VERSION'),
    'settings API must stamp themeVersion so the pick sticks');
  const settings = read('app/dashboard/settings/page.js');
  assert.ok(settings.includes('মেনু থিম') && settings.includes('কালো')
    && settings.includes('সাদা'), 'settings theme toggle missing');
  const layout = read('app/dashboard/layout.js');
  assert.ok(layout.includes('getDashboardTheme(user)'), 'layout must apply saved theme (no flash)');
});

test('page design defaults + whitelist sanitize', () => {
  assert.deepEqual(cleanPageDesign(null), DEFAULT_PAGE_DESIGN);
  assert.deepEqual(cleanPageDesign({}), DEFAULT_PAGE_DESIGN);
  assert.deepEqual(
    cleanPageDesign({ font: 'galada', buttonStyle: 'solid', buttonAnimation: 'pulse' }),
    { font: 'galada', buttonStyle: 'solid', buttonAnimation: 'pulse', themeColor: '', pageWidth: 1240 },
  );
  // Arbitrary input can never reach the storefront.
  assert.deepEqual(
    cleanPageDesign({ font: 'x;}</style><script>', buttonStyle: 'evil', buttonAnimation: 'spin' }),
    DEFAULT_PAGE_DESIGN,
  );
  assert.equal(getPageDesign({}).font, 'hind-siliguri');
  assert.equal(getPageDesign({ design: { font: 'tiro-bangla' } }).font, 'tiro-bangla');
  assert.ok(PAGE_FONTS.length >= 5 && PAGE_FONTS[0].id === 'hind-siliguri');
  assert.equal(BUTTON_STYLES.length, 3);
  assert.ok(BUTTON_ANIMATIONS.some((a) => a.id === 'shine'));
  assert.ok(BUTTON_ANIMATIONS.some((a) => a.id === 'pulse'));
  assert.ok(BUTTON_ANIMATIONS.some((a) => a.id === 'gradient'));
  assert.ok(getPageFont({ font: 'baloo-da-2' }).family.includes('Baloo Da 2'));
  assert.ok(googleFontsHref([PAGE_FONTS[1]]).includes('Noto+Sans+Bengali'));
});

test('page design round-trips through store mapping + API + SQL', () => {
  const store = read('lib/store.js');
  assert.ok(store.includes('design: r.design || null'), 'pageFromRow must read design');
  assert.ok(store.includes('row.design = p.design'), 'pageToRow must write design');
  assert.ok(store.includes('design: design || null'), 'createPage must store design');
  const api = read('app/api/me/[resource]/route.js');
  assert.ok(api.includes('cleanPageDesign(body.design)'), 'API must sanitise design');
  const sql = read('supabase-saas-setup.sql');
  assert.ok(sql.includes('add column if not exists design jsonb'), 'SQL design column missing');
  // Phase 21: the design card moved to a shared component (editor +
  // স্টাইল tab) — the editor must render it, the card keeps the fields.
  const editor = read('app/dashboard/pages/[id]/edit/page.js');
  assert.ok(editor.includes('PageDesignCard'), 'editor missing PageDesignCard');
  const card = read('components/PageDesignCard.js');
  for (const needle of ['PAGE_FONTS', 'BUTTON_STYLES',
    'BUTTON_ANIMATIONS', 'পেজের ফন্ট', 'অর্ডার বাটনের স্টাইল']) {
    assert.ok(card.includes(needle), `design card missing ${needle}`);
  }
});

test('templates carry no emoji; order CTAs use professional SVG icons', () => {
  const product = { name: 'ঘড়ি', subtitle: 'টেকসই', price: 999, regularPrice: 1200, images: [] };
  for (const id of ['watch', 'salat-hijab', 'classic-sales', 'story-style', 'quick-order']) {
    const json = JSON.stringify(buildSections(id, product));
    assert.ok(!EMOJI.test(json), `${id} template copy still contains emoji`);
  }
  for (const rel of ['components/SectionRenderer.js', 'components/PageShell.js',
    'components/OrderForm.js', 'lib/templates.js']) {
    assert.ok(!EMOJI.test(read(rel)), `${rel} still contains emoji`);
  }
  const renderer = read('components/SectionRenderer.js');
  assert.ok(renderer.includes('IconCart') && renderer.includes('order-cta'));
  const shell = read('components/PageShell.js');
  assert.ok(shell.includes('btn-style-') && shell.includes('btn-anim-')
    && shell.includes('IconCart'), 'PageShell must apply design classes + icon');
  const globals = read('app/globals.css');
  for (const needle of ['.btn-style-solid', '.btn-style-outline',
    '.btn-anim-shine', '.btn-anim-pulse', '.btn-anim-gradient',
    '@keyframes lp-btn-shine', 'prefers-reduced-motion']) {
    assert.ok(globals.includes(needle), `globals.css missing ${needle}`);
  }
});

test('loading treatment: skeletons + spinner, no bare loading text', () => {
  const loading = read('app/dashboard/loading.js');
  assert.ok(loading.includes('SkeletonPage'), 'dashboard loading.js must paint a skeleton');
  const sk = read('components/Skeleton.js');
  for (const needle of ['SkeletonPage', 'SkeletonTable', 'SkeletonList',
    'SkeletonForm', 'Spinner', 'BusyText', 'brand-spinner']) {
    assert.ok(sk.includes(needle), `Skeleton.js missing ${needle}`);
  }
  const globals = read('app/globals.css');
  for (const needle of ['@keyframes sk-shimmer', '.brand-spinner',
    ]) {
    assert.ok(globals.includes(needle), `globals.css missing ${needle}`);
  }
  // No dashboard screen may fall back to plain loading text.
  const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  for (const rel of [...walk('app/dashboard'), 'components/MediaPicker.js']) {
    if (!rel.endsWith('.js')) continue;
    assert.ok(!/>লোড হচ্ছে…</.test(read(rel)) && !read(rel).includes("'লোড হচ্ছে…'"), `${rel} still shows bare loading text`);
  }
  // Perf: layout + editor fetches are parallel, not serial waterfalls.
  assert.ok(read('app/dashboard/layout.js').includes('Promise.all'),
    'layout queries must run in parallel');
  assert.ok(read('app/dashboard/pages/[id]/edit/page.js')
    .includes("api('/api/me/pages'),\n        api('/api/me/products')"),
    'editor pages+products must fetch in parallel');
});
