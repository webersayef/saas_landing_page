// Phase 83 — social reflect upward + 80% glass menu drawer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const p83 = css.slice(css.indexOf('Phase 83'));
const home = fs.readFileSync(new URL('../components/HomePage.js', import.meta.url), 'utf8');

test('social reflect goes upward, slightly more than before', () => {
  assert.ok(p83.includes('transform:translateY(-8px) rotate(16deg) scale(1.05)'));
  assert.ok(p83.includes('transform:translateY(-4px) scale(1.04)'));
  assert.ok(!p83.includes('rotate(35deg)'));
});

test('menu drawer: 80% width, full height, header glass', () => {
  assert.ok(p83.includes('width:80vw'));
  assert.ok(p83.includes('height:100dvh'));
  assert.ok(p83.includes('backdrop-filter:blur(20px) saturate(165%)'));
  assert.ok(p83.includes('transform:translateX(105%)'));
  assert.ok(p83.includes('.mkt-mobile-menu.open{transform:translateX(0)'));
});

test('open lag fixed: no hidden toggle, drawer outside header, no per-card blur', () => {
  assert.ok(!home.includes(' hidden={!menuOpen}'));
  assert.ok(home.indexOf('</header>', home.indexOf('mkt-menu-btn')) < home.indexOf('mkt-menu-scrim'));
  assert.ok(p83.includes('-webkit-backdrop-filter:none;backdrop-filter:none'));
  assert.ok(p83.includes('will-change:transform'));
});

test('hamburger slightly smaller + nicer items with icon chips', () => {
  assert.ok(p83.includes('.mkt-menu-btn{width:38px;height:38px'));
  assert.ok(home.includes('mkt-mobile-ico'));
  assert.ok(home.includes('mkt-mobile-close'));
  assert.ok(home.includes('mkt-menu-scrim'));
});

test('menu auth buttons side by side with owner text', () => {
  const i18n = fs.readFileSync(new URL('../lib/home-i18n.js', import.meta.url), 'utf8');
  assert.ok(p83.includes('.mkt-mobile-auth{grid-template-columns:1fr 1fr'));
  assert.ok(i18n.includes("register: 'রেজিস্টার করুন'"));
  assert.ok(i18n.includes("loginMenu: 'লগইন করুন'"));
  assert.ok(home.includes('{t.nav.loginMenu}'));
});
