// Phase 32 — checkout redesign (CO Landing Pages plugin model):
// Settings চেকআউট tab with 6 sub-tabs, product badge/default qty/
// variation swatch-pill, one-click theme colour, labels BN/EN,
// thank-you text, storefront card checkout + shine button + sticky.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cleanPageSettings, productMetaFor, variationDisplay,
  colorValueForLabel, CHECKOUT_THEME_PRESETS, CHECKOUT_LABEL_PRESETS,
} from '../lib/page-settings.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('phase32 settings model: meta, theme, labels, thank-you sanitised', () => {
  const s = cleanPageSettings({
    productMeta: { p1: { badge: 'সেরা অফার', badgeColor: '#E11D48', defaultQty: 99, variationStyle: 'swatch' },
      p2: { badgeColor: 'red;evil', defaultQty: 0, variationStyle: 'x' } },
    checkoutStyle: { themeColor: '#16A34A', stickyMobile: false },
    labels: { total: 'Grand Total', orderButton: 'Order Now', junk: 'x' },
    thankYou: { title: 'Thanks!', message: 'We will call you.' },
  });
  assert.equal(s.productMeta.p1.defaultQty, 10);
  assert.equal(s.productMeta.p1.badgeColor, '#e11d48');
  assert.equal(s.productMeta.p2.badgeColor, '#e11d48', 'bad colour falls back');
  assert.equal(s.productMeta.p2.defaultQty, 1);
  assert.equal(s.productMeta.p2.variationStyle, 'auto');
  assert.equal(s.checkoutStyle.themeColor, '#16a34a');
  assert.equal(s.checkoutStyle.stickyMobile, false);
  assert.equal(s.labels.total, 'Grand Total');
  assert.equal(s.labels.productsTitle, 'পণ্য বেছে নিন', 'missing label defaults');
  assert.equal(s.thankYou.title, 'Thanks!');
  const d = cleanPageSettings(null);
  assert.equal(d.checkoutStyle.themeColor, '#7c3aed');
  assert.equal(d.checkoutStyle.stickyMobile, true);
  assert.deepEqual(productMetaFor(d, 'nope').defaultQty, 1);
  assert.ok(CHECKOUT_THEME_PRESETS.length >= 6, 'one-click presets');
  assert.equal(CHECKOUT_LABEL_PRESETS.en.total, 'Total');
});

test('phase32 variation display: colour swatches vs pills', () => {
  assert.equal(colorValueForLabel('কালো'), '#111827');
  assert.equal(colorValueForLabel('Navy Blue'), '#1e3a8a');
  assert.equal(colorValueForLabel('XL'), null);
  const colour = { name: 'রঙ', options: [{ label: 'লাল' }, { label: 'নীল' }] };
  const size = { name: 'সাইজ', options: [{ label: 'M' }, { label: 'L' }] };
  assert.equal(variationDisplay(colour), 'swatch');
  assert.equal(variationDisplay(size), 'pill');
  assert.equal(variationDisplay(colour, 'pill'), 'pill', 'owner override');
  assert.equal(variationDisplay(size, 'swatch'), 'pill', 'no colour values → pill');
});

test('phase32 structure: checkout tab, 6 sub-tabs, one save', () => {
  const settings = read('app/dashboard/pages/[id]/settings/page.js');
  assert.ok(settings.includes("{ id: 'checkout', label: 'চেকআউট' }"), 'checkout tab');
  for (const label of ['সাধারণ', 'প্রোডাক্ট', 'ফর্ম ফিল্ড', 'স্টাইল', 'থ্যাংক ইউ', 'লেবেল']) {
    assert.ok(settings.includes(`label: '${label}'`), `sub-tab ${label}`);
  }
  assert.equal((settings.match(/সেভ করুন/g) || []).length, 1, 'ONE Save');
  assert.ok(settings.includes('CHECKOUT_THEME_PRESETS'), 'theme presets');
  assert.ok(settings.includes('co-style-preview'), 'instant style preview');
  assert.ok(settings.includes('CHECKOUT_LABEL_PRESETS.bn'), 'BN preset');
  const cards = read('components/PageSettingsCards.js');
  for (const k of ['ব্যাজ', 'ডিফল্ট পরিমাণ', 'ভ্যারিয়েশন স্টাইল', 'কালার সোয়াচ']) {
    assert.ok(cards.includes(k), `product meta control ${k}`);
  }
});

test('phase32 storefront: card checkout, shine, sticky, instant select', () => {
  const form = read('components/OrderForm.js');
  for (const k of ['co2-card', 'co2-pcard', 'co2-badge', 'co2-swatch',
    'co2-cod', 'co2-order-btn', 'co2-btn-shine', 'co2-sticky',
    'co2-free-progress', 'labels.productsTitle', 'defaultQty']) {
    assert.ok(form.includes(k), `checkout ${k}`);
  }
  assert.ok(!form.includes('skeleton'), 'no loading skeleton — server-rendered');
  const css = read('app/globals.css');
  assert.ok(css.includes('@keyframes co2-shine'), 'shine animation');
  assert.ok(css.includes('prefers-reduced-motion'), 'reduced motion respected');
  assert.ok(css.includes('--co-theme'), 'theme colour variable');
  const ty = read('app/s/[slug]/thank-you/page.js');
  assert.ok(ty.includes('getPageSettings(page).thankYou'), 'thank-you text wired');
});
