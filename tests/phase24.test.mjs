// Phase 23b/24 — neat-clean tabs (no instruction text) + dashboard
// language select (Bangla default, English optional, per-user).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cleanDashboardLanguage, getDashboardLanguage, translateDashboardText,
} from '../lib/i18n.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('language: Bangla default, only exact en switches', () => {
  assert.equal(cleanDashboardLanguage(undefined), 'bn');
  assert.equal(cleanDashboardLanguage('en'), 'en');
  assert.equal(cleanDashboardLanguage('EN'), 'bn');
  assert.equal(cleanDashboardLanguage('fr'), 'bn');
  assert.equal(getDashboardLanguage(null), 'bn');
  assert.equal(getDashboardLanguage({ modules: { dashboard: { language: 'en' } } }), 'en');
  assert.equal(getDashboardLanguage({ modules: { dashboard: { theme: 'dark' } } }), 'bn');
});

test('translate: Bangla mode is byte-identical (default unchanged)', () => {
  const s = 'অর্ডারসমূহ (৫)';
  assert.equal(translateDashboardText(s, 'bn'), s);
  assert.equal(translateDashboardText(s, undefined), s);
});

test('translate: English chrome, digits, seller content untouched', () => {
  assert.equal(translateDashboardText('অর্ডারসমূহ', 'en'), 'Orders');
  assert.equal(translateDashboardText('সেভ করুন', 'en'), 'Save');
  assert.equal(translateDashboardText('মোট অর্ডার ১২টি', 'en'), 'Total Orders 12');
  assert.equal(translateDashboardText('পিক্সেল ও মার্কেটিং', 'en'), 'Pixel & Marketing');
  assert.equal(translateDashboardText('কুরিয়ার ইন্টিগ্রেশন', 'en'), 'Courier Integration');
  assert.equal(translateDashboardText('ভাষা / Language', 'en'), 'Language / Language');
  // Seller/customer content with no dictionary match stays as-is.
  assert.equal(translateDashboardText('আমার অর্গানিক শপ', 'en'), 'আমার অর্গানিক শপ');
  assert.equal(translateDashboardText('Steadfast', 'en'), 'Steadfast');
});

test('tabs decluttered: no instruction notes or hints in marketing/courier', () => {
  for (const p of ['app/dashboard/marketing/page.js', 'app/dashboard/courier/page.js']) {
    const src = read(p);
    assert.ok(!src.includes('settings-note'), `${p} still has instruction notes`);
    assert.ok(!src.includes('hint='), `${p} still has enable hints`);
    assert.ok(!src.includes('পাবেন'), `${p} still has "where to find" instructions`);
  }
});

test('language wiring: settings toggle, layout, partial API merge', () => {
  const settings = read('app/dashboard/settings/page.js');
  assert.ok(settings.includes('chooseLanguage'));
  assert.ok(settings.includes("funnelbd:dashboard-language"));
  assert.ok(settings.includes('data-no-translate'));
  const layout = read('app/dashboard/layout.js');
  assert.ok(layout.includes('DashboardLanguage'));
  assert.ok(layout.includes('getDashboardLanguage(user)'));
  const api = read('app/api/me/[resource]/route.js');
  assert.ok(api.includes('cleanDashboardLanguage(dash.language)'));
  // Partial merge: saving language must not wipe theme and vice versa.
  assert.ok(api.includes("if ('theme' in dash)"));
  assert.ok(api.includes("if ('language' in dash)"));
});
