// Phase 79 — template button text/padding, FAQ arrow-only,
// feature cards glossy white 2px border.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const i18n = fs.readFileSync(new URL('../lib/home-i18n.js', import.meta.url), 'utf8');
const p79 = css.slice(css.indexOf('Phase 79'));

test('template preview button text is just প্রিভিউ, import unchanged', () => {
  assert.ok(i18n.includes("preview: 'প্রিভিউ'"));
  assert.ok(!i18n.includes('প্রিভিউ দেখুন'));
  const home = fs.readFileSync(new URL('../components/HomePage.js', import.meta.url), 'utf8');
  assert.ok(home.includes("'ইম্পোর্ট করুন'"));
});

test('both template buttons have clear side padding, stacked on phone', () => {
  assert.ok(p79.includes('.tpl-preview-btn,.tpl-import-btn{padding:10px 24px'));
  assert.ok(p79.includes('.tpl-actions{flex-direction:column'));
  assert.ok(p79.includes('.tpl-actions a{width:100%;padding:11px 24px'));
});

test('FAQ open state shows arrow only, no minus marker', () => {
  assert.ok(p79.includes('.faq summary::after,.faq details[open] summary::after{content:none;display:none}'));
});

test('glossy feature cards dropped by owner, previous plain cards stay', () => {
  assert.ok(!css.includes('Phase 81'));
  assert.ok(!css.includes('rgba(217,217,217,.58)'));
  assert.ok(!p79.includes('.mkt .feat{position:relative;overflow:hidden'));
  assert.ok(css.includes('.feat { background:#fff;'));
});

test('sticky header glass blur with top/bottom padding gap', () => {
  assert.ok(p79.includes('background:rgba(255,255,255,.62)'));
  assert.ok(p79.includes('backdrop-filter:blur(18px) saturate(160%)'));
  assert.ok(p79.includes('-webkit-backdrop-filter:blur(18px) saturate(160%)'));
  assert.ok(p79.includes('.mkt-header-in{padding-top:18px;padding-bottom:18px}'));
  assert.ok(p79.includes('.mkt[data-theme="dark"] .mkt-header{background:rgba(0,10,1,.55)'));
  assert.ok(p79.includes('@supports not'));
});
