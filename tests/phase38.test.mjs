import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('phase38 homepage: animated demos, pricing, links', () => {
  const home = read('app/page.js');
  for (const k of ['FunnelBD', 'EditorDemo', 'OrderDemo', 'RecoverDemo',
    'float-chip', 'mkt-marquee', 'href="/login"', 'href="/register"',
    'priceWithPricing', 'getEffectivePricing']) {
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
  assert.ok(home.includes('bnDigits(prices[0])'));
  assert.ok(css.includes('.mkt-header-in { display:flex; align-items:center; gap:26px; padding-top:13px; padding-bottom:13px; }'));
  assert.ok(css.includes('@media (max-width:640px) { .mkt-wrap { padding:0 16px; } }'));
  const fx = read('components/HomeFx.js');
  assert.ok(fx.includes('IntersectionObserver'));
  assert.ok(fx.includes('prefers-reduced-motion'));
});

test('phase38 cards: clean thumbs cache-busted, hover-scroll faster', () => {
  // Thumbnails are served immutable; the ?v=2 busts the old
  // banner-baked thumbnails out of browsers/CDN (owner screenshot).
  const home = read('app/page.js');
  const picker = read('app/dashboard/pages/new/page.js');
  assert.ok(home.includes('/api/img/template-thumbs/${t.id}.jpg?v=2'));
  assert.ok(picker.includes('/api/img/template-thumbs/${template.id}.jpg?v=2'));
  // Hover-scroll 4.5s (was 9s — owner: too slow), both surfaces.
  const css = read('app/globals.css');
  const dash = read('app/dashboard/dashboard.css');
  assert.ok(css.includes('transition:transform 4.5s ease-in-out;'));
  assert.ok(dash.includes('transform 4.5s ease-in-out;'));
  assert.ok(!css.includes('transform 9s ease-in-out'));
  assert.ok(!dash.includes('transform 9s ease-in-out'));
});
