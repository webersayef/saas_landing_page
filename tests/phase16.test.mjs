// Phase 16 — faithful template rebuild (scope: the two landing
// templates only). Whole-page theme tokens, unchanged template
// stacks, product-shaped preview placeholders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { getTheme, buildSections } = await import('../lib/templates.js');
const { getPreviewData } = await import('../lib/preview-data.js');

const product = {
  name: 'প্রিমিয়াম ঘড়ি', subtitle: 'টেকসই ডিজাইন', price: 999, regularPrice: 1200,
  imageUrl: 'https://x/w.jpg', images: ['https://x/w.jpg'],
};

test('watch theme is black-premium whole-page', () => {
  const t = getTheme('watch');
  assert.equal(t.themed, true);
  assert.equal(t.bg, '#0d0906');
  assert.equal(t.primary, '#ec592d'); // source CTA orange
  assert.equal(t.gold, '#ecc02d');
  assert.equal(t.price, '#ecc02d');
  assert.ok(t.ink && t.card && t.cardBorder && t.heading);
});

test('salat theme keeps source palette', () => {
  const t = getTheme('salat-hijab');
  assert.equal(t.primary, '#f17909');
  assert.equal(t.price, '#ff2020');
  assert.equal(t.problemBg, '#ffe4e4');
  assert.equal(t.solutionBg, '#caffd1');
  assert.ok(t.bg && t.ink && t.card);
});

test('template stacks unchanged (DESIGN-SPEC order)', () => {
  assert.deepEqual(buildSections('watch', product).map((s) => s.type), [
    'hero', 'benefits', 'ctaBanner', 'benefits', 'ctaBanner',
    'colorOptions', 'offer', 'ctaBanner', 'orderForm', 'contact',
  ]);
  assert.deepEqual(buildSections('salat-hijab', product).map((s) => s.type), [
    'hero', 'gallery', 'benefits', 'problemSolution', 'ctaBanner',
    'offer', 'benefits', 'contact', 'orderForm',
  ]);
});

test('preview placeholders are product-shaped SVG art, not text blocks', () => {
  for (const id of ['watch', 'salat-hijab']) {
    const demo = getPreviewData(id);
    assert.ok(demo.product.images.length >= 3, id);
    for (const img of demo.product.images) {
      assert.ok(img.startsWith('data:image/svg+xml'), id);
      const decoded = decodeURIComponent(img);
      assert.ok(decoded.includes('<path') || decoded.includes('<circle'), id);
      assert.ok(!decoded.includes('>WATCH<') && !decoded.includes('>HIJAB<'), id);
    }
  }
});

test('globals carry the Phase 16 scoped template styles', () => {
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
  for (const marker of ['.tpl-watch', '.lp-cta', '.lp-offer', '.lp-check',
    '.lp-checkout', '@media (max-width: 640px)']) {
    assert.ok(css.includes(marker), marker);
  }
  // No editor/dashboard scope creep in this phase's CSS block.
  const block = css.slice(css.indexOf('Phase 16'));
  assert.ok(!block.includes('.dash-shell'), 'dashboard untouched');
});
