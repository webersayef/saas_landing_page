// Phase 20 — owner corrections from live screenshots:
// 1. Template preview images must SHOW (eager load, fixed
//    aspect-ratio frame, onError fallback — never an empty box).
// 2. New-page flow + editor reorganised for easy use.
// 3. Orders table: essential columns only, NO horizontal scroll;
//    address/page/verify/courier move to quick-view/detail.
// 4. Sidebar parent label click navigates to the default page;
//    only the chevron toggles the submenu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('template thumbnails load eagerly with a never-broken fallback', () => {
  const page = read('app/dashboard/pages/new/page.js');
  assert.ok(page.includes('loading="eager"'), 'thumbs must load eagerly');
  assert.ok(!page.includes('loading="lazy"'), 'lazy thumbs were the bug');
  assert.ok(page.includes('onError'), 'onError fallback required');
  assert.ok(page.includes('tpl-thumb-fallback'), 'gradient fallback panel');
  assert.ok(page.includes('/template-thumbs/'), 'screenshot thumbs kept');
  assert.ok(page.includes('প্রিভিউ দেখুন'), 'preview action kept');
  assert.ok(page.includes('সিলেক্ট হয়েছে'), 'selected state kept');
  const css = read('app/dashboard/dashboard.css');
  assert.ok(/\.tpl-thumb\s*\{[^}]*aspect-ratio/.test(css), 'fixed aspect-ratio frame');
  assert.ok(/\.tpl-img\s*\{[^}]*object-fit:\s*cover/.test(css), 'cover fit');
  assert.ok(/\.tpl-img\s*\{[^}]*object-position:\s*top/.test(css), 'top anchored');
  assert.ok(css.includes('.tpl-card.selected'), 'gradient-ring selected card');
  assert.ok(css.includes('.tpl-check'), 'selected check badge');
});

test('new-page flow is numbered step cards with a live link preview', () => {
  const page = read('app/dashboard/pages/new/page.js');
  assert.ok(page.includes('StepCard'), 'step cards');
  assert.ok(page.includes('previewSlug'), 'live link preview'); // Phase 21: helper in lib/page-links
  assert.ok(page.includes('editor-savebar'), 'sticky save bar kept');
});

test('editor: grouped fields, mobile edit/preview toggle, no dirty note', () => {
  const editor = read('app/dashboard/pages/[id]/edit/page.js');
  assert.ok(editor.includes('sec-body'), 'grouped field panel');
  assert.ok(editor.includes('editor-mobile-toggle'), 'mobile pane toggle');
  // Phase 34 (owner): the unpublished-changes text is removed —
  // the sticky Publish button's disabled state says it instead.
  assert.ok(!editor.includes('dirty-note'), 'dirty note removed (Phase 34)');
  assert.ok(!editor.includes('Publish হয়নি এমন বদল আছে'), 'dirty text removed (Phase 34)');
  assert.ok(editor.includes('drag-handle'), 'drag handle kept');
  assert.ok(editor.includes('sec-toggle'), 'on/off switch kept');
  assert.ok(editor.includes('insert-icon-btn'), 'insert-anywhere kept'); // Phase 27: icon-only
});

test('orders table: essential columns, no forced horizontal scroll', () => {
  const page = read('app/dashboard/orders/page.js');
  const thead = page.slice(page.indexOf('<thead>'), page.indexOf('</thead>'));
  for (const col of ['অর্ডার', 'কাস্টমার', 'প্রোডাক্ট', 'মোট', 'স্ট্যাটাস', 'অ্যাকশন']) {
    assert.ok(thead.includes(col), `essential column ${col}`);
  }
  for (const banned of ['ঠিকানা', 'যাচাই', 'কুরিয়ার', '<th>পেজ</th>']) {
    assert.ok(!thead.includes(banned), `${banned} must leave the table`);
  }
  // Clicking order id / customer name opens the full detail.
  assert.ok(page.includes('ord-id-link'), 'clickable order id');
  assert.ok(page.includes('ord-name-link'), 'clickable customer name');
  // Removed details live in quick-view instead.
  assert.ok(page.includes('qv-courier'), 'courier send inside quick-view');
  assert.ok(page.includes('কল করে যাচাই করুন'), 'verify warning inside quick-view');
  const css = read('app/dashboard/dashboard.css');
  const p20 = css.slice(css.indexOf('Phase 20'));
  assert.ok(/\.orders-wrap \.orders-table\s*\{[^}]*min-width:\s*0/.test(p20),
    'Phase 20 kills the 1020px min-width that forced h-scroll');
  assert.ok(p20.includes('data-label'), 'mobile card rows use labels');
});

test('sidebar parent label navigates; chevron alone toggles submenu', () => {
  const nav = read('components/DashboardNav.js');
  assert.ok(nav.includes('sb-parent'), 'parent is a link');
  assert.ok(nav.includes('href={item.href}'), 'parent goes to default page');
  assert.ok(nav.includes('sb-chevron-btn'), 'separate chevron toggle');
  assert.ok(nav.includes('onChevronClick'), 'chevron handler');
  assert.ok(!nav.includes('onParentClick'), 'old toggle-only parent is gone');
  // Default pages the owner named.
  for (const href of ["href: '/dashboard/orders'", "href: '/dashboard/products'",
    "href: '/dashboard/pages'", "href: '/dashboard/courier'"]) {
    assert.ok(nav.includes(href), `default page ${href}`);
  }
});
