import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
const nav = fs.readFileSync(new URL('../components/DashboardNav.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../app/dashboard/dashboard.css', import.meta.url), 'utf8');
const pages = fs.readFileSync(new URL('../app/dashboard/pages/page.js', import.meta.url), 'utf8');
const products = fs.readFileSync(new URL('../app/dashboard/products/page.js', import.meta.url), 'utf8');

test('pages/products sidebar: direct list, no submenu at all', () => {
  assert.ok(nav.includes("href: '/dashboard/pages'"));
  assert.ok(nav.includes("href: '/dashboard/products'"));
  assert.ok(!nav.includes('addHref'));
  assert.ok(!nav.includes('listLabel'));
  assert.ok(!nav.includes('সব ল্যান্ডিং পেজ'));
  assert.ok(!nav.includes('sb-sub-add'));
  assert.ok(!css.includes('.sb-sub-add'));
});

test('main screen professional add buttons, not gradient', () => {
  assert.ok(pages.includes('className="main-add-btn" href="/dashboard/pages/new"'));
  assert.ok(products.includes('className="main-add-btn" href="/dashboard/products/new"'));
  assert.ok(css.includes('.main-add-btn'));
  const block = css.slice(css.indexOf('.main-add-btn{'), css.indexOf('.pages-empty{'));
  assert.ok(!block.includes('gradient'));
});

test('empty pages without subscription prompts subscription purchase', () => {
  assert.ok(pages.includes('আপনার এই মুহূর্তে কোনো ল্যান্ডিং পেজ নেই'));
  assert.ok(pages.includes('সাবস্ক্রিপশন কিনুন'));
  assert.ok(pages.includes('href="/dashboard/wallet#packages"'));
  assert.ok(pages.includes('setPlan(p.plan || null)'));
});
