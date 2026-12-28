import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('phase38 homepage: animated demos, pricing, links', () => {
  const home = read('app/page.js') + read('components/HomePage.js') + read('lib/home-i18n.js');
  for (const k of ['FunnelBD', 'EditorDemo', 'OrderDemo', 'RecoverDemo',
    'float-chip', 'mkt-marquee', 'href="/login"', 'href="/register"',
    'priceWithPricing', 'getSettings']) {
    assert.ok(home.includes(k), `page ${k}`);
  }
  // No emoji feature icons on the new homepage.
  assert.ok(!home.includes('🖱️') && !home.includes('🚀'));
  const css = read('app/globals.css');
  for (const k of ['hero-blob', 'hero-dots', '@keyframes cursorMove',
    '@keyframes odNew', '@keyframes evHot', '@keyframes marquee',
    'prefers-reduced-motion:reduce', '.mkt.fx-on .reveal']) {
    assert.ok(css.includes(k), `css ${k}`);
  }
  // Owner hero correction: price-led headline, dynamic starting price
  // in Bangla digits; header must not wipe the wrap side padding.
  assert.ok(home.includes('টাকাতেই'));
  assert.ok(home.includes('ডোমেইন-হোস্টিংয়ের খরচ ছাড়াই'));
  assert.ok(home.includes('bnDigits(startPrice)'));
  assert.ok(css.includes('.mkt-header-in { display:flex; align-items:center; gap:26px; padding-top:13px; padding-bottom:13px; }'));
  assert.ok(css.includes('@media (max-width:640px) { .mkt-wrap { padding:0 16px; } }'));
  const fx = read('components/HomeFx.js');
  assert.ok(fx.includes('IntersectionObserver'));
  assert.ok(fx.includes('prefers-reduced-motion'));
});

test('phase38 cards: clean thumbs cache-busted (framed photo phase39)', () => {
  // Thumbnails are served immutable; ?v=4 busts the old
  // hover-scroll thumbnails out of browsers/CDN (owner screenshot).
  const home = read('app/page.js') + read('components/HomePage.js') + read('lib/home-i18n.js');
  const picker = read('app/dashboard/pages/new/page.js');
  assert.ok(home.includes('tpl.photoUrl'), 'homepage card photo from demo list (phase40)');
  assert.ok(picker.includes('/api/img/template-thumbs/${template.id}.jpg?v=4'));
});
