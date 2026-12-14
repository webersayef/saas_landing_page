// Phase 14 — dashboard parity port guards.
// These are static-surface tests for the risks the parity map
// flagged: dashboard CSS must stay scoped (never pollute the
// shared globals the storefront/marketing depend on), the nav
// must carry every demo-order menu + SaaS wallet, the template
// picker must be screenshot boxes (no iframe), and every template
// must ship a thumbnail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMPLATES } from '../lib/templates.js';
import IMAGES from '../lib/images-data.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('dashboard CSS is fully scoped under .dash-shell', () => {
  const css = read('app/dashboard/dashboard.css')
    .replace(/\/\*[\s\S]*?\*\//g, ''); // strip comments
  // Every style rule selector must start with .dash-shell (media
  // query wrappers and keyframe-less at-rules excluded).
  const selectors = [];
  for (const chunk of css.split('}')) {
    const head = chunk.split('{')[0].trim();
    if (!head || head.startsWith('@')) continue;
    // A chunk may contain a closing media brace before the selector.
    const sel = head.split('\n').map((s) => s.trim()).filter(Boolean).pop() || '';
    if (sel) selectors.push(sel);
  }
  assert.ok(selectors.length > 80, `expected a full design system, got ${selectors.length} rules`);
  for (const sel of selectors) {
    for (const part of sel.split(',')) {
      assert.ok(
        part.trim().startsWith('.dash-shell'),
        `unscoped dashboard selector leaks to shared surfaces: ${part.trim()}`,
      );
    }
  }
  // Demo tokens + shell metrics present.
  // Phase 17 superseded the demo shell with the owner's own light
  // sidebar (+ dark token swap); scoping is still pinned here.
  for (const needle of ['--sb-w: 264px', '--sb-w-collapsed: 76px',
    '--sb-bg: #ffffff', '--page-bg: #f7f7fc', '.sb-sub-list',
    '@media (max-width: 900px)']) {
    assert.ok(css.includes(needle), `dashboard.css missing ${needle}`);
  }
});

test('layout uses the demo shell and keeps SaaS extras', () => {
  const layout = read('app/dashboard/layout.js');
  for (const needle of ['DashboardNav', 'SubscriptionBanner',
    'walletBalance', 'supportPhone', 'initialTheme',
    "import './dashboard.css'"]) {
    assert.ok(layout.includes(needle), `layout missing ${needle}`);
  }
  // Locked tenants must still reach the wallet: no gating added.
  assert.ok(!/status\s*===\s*'locked'|isLocked/.test(layout), 'layout must not gate on subscription lock');
});

test('nav carries the SaaS menu order + wallet, with accordion groups', () => {
  const nav = read('components/DashboardNav.js');
  const order = [
    '/dashboard/pages', '/dashboard', '/dashboard/orders',
    '/dashboard/incomplete', '/dashboard/products', '/dashboard/media',
    '/dashboard/blocker', '/dashboard/courier', '/dashboard/marketing',
    '/dashboard/wallet', '/dashboard/settings',
  ];
  let last = -1;
  for (const href of order) {
    const idx = nav.indexOf(`href: '${href}'`);
    assert.ok(idx > last, `nav item ${href} missing or out of demo order`);
    last = idx;
  }
  for (const needle of ['sb-sub-list', 'sb-chevron', 'sb-badge',
    'sb-collapse', 'sb-overlay', 'sb-tip', 'সাইট দেখুন']) {
    assert.ok(nav.includes(needle), `nav missing ${needle}`);
  }
});

test('new IA routes exist as thin wrappers over existing APIs', () => {
  for (const rel of [
    'app/dashboard/courier/page.js',
    'app/dashboard/courier/steadfast/page.js',
    'app/dashboard/courier/pathao/page.js',
    'app/dashboard/marketing/page.js',
    'app/dashboard/blocker/page.js',
    'app/dashboard/pages/new/page.js',
    'app/dashboard/orders/[id]/page.js',
  ]) {
    assert.ok(fs.existsSync(path.join(root, rel)), `missing route ${rel}`);
  }
  const settings = read('app/dashboard/settings/page.js');
  // Single source of truth: courier/protection/pixel forms moved out.
  assert.ok(!settings.includes('steadfastApiKey'), 'settings still duplicates courier form');
  assert.ok(!settings.includes('blockedPhones'), 'settings still duplicates blocker form');
});

test('template picker is screenshot boxes with select + Save, no iframe', () => {
  // Phase 18: owner's instruction superseded instant-import — cards
  // only select; the explicit Save button creates the page.
  const picker = read('app/dashboard/pages/new/page.js');
  assert.ok(picker.includes('/template-thumbs/'), 'picker must use screenshot thumbnails');
  assert.ok(picker.includes('Save করুন'), 'picker flow must have an explicit Save button');
  assert.ok(!picker.includes('ইম্পোর্ট করুন'), 'no instant-create import button');
  assert.ok(picker.includes('প্রিভিউ দেখুন'), 'picker keeps a secondary live-preview link');
  assert.ok(!picker.includes('<iframe'), 'picker must not use iframe previews');
  const list = read('app/dashboard/pages/page.js');
  assert.ok(!list.includes('<iframe'), 'pages list must not carry the old iframe picker');
  assert.ok(!/[^/]prompt\(/.test(list.replace(/\/\/.*$/gm, '')), 'pages list must not use prompt() rename');
});

test('every template ships a thumbnail image', () => {
  // Phase 25 push fix: thumbnails are packed as base64 in
  // lib/images-data.js and served via /api/img (binary files
  // cannot go through the code push).
  for (const t of TEMPLATES) {
    const b64 = IMAGES[`template-thumbs/${t.id}.jpg`];
    assert.ok(b64, `missing thumbnail for template ${t.id}`);
    const buf = Buffer.from(b64, 'base64');
    assert.ok(buf.length > 5000, `thumbnail ${t.id} suspiciously small (${buf.length}B)`);
    assert.deepEqual([...buf.subarray(0, 2)], [0xff, 0xd8], `${t.id} is not a JPEG`);
  }
});
