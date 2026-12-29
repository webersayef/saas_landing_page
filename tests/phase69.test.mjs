import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/dashboard/dashboard.css', import.meta.url), 'utf8');
test('dashboard brand tokens are neon lime, no purple left', () => {
  assert.match(css, /--brand-1: #a2f602;/);
  assert.match(css, /--brand-grad: linear-gradient\(120deg, #c6ff4d, #a2f602 45%, #4caf00\);/);
  assert.doesNotMatch(css, /#7c3aed|#c026d3|124, ?58, ?237/);
});
test('restrained: white-on-white secondary, black text on lime primary', () => {
  const p = css.slice(css.indexOf('/* Phase 69') >= 0 ? css.indexOf('Phase 69') : css.length);
  assert.match(css, /\.dash-shell \.cta-btn, \.dash-shell \.btn \{\n  color: #071300;/);
  assert.match(css, /\.dash-shell \.edit-btn, \.dash-shell \.btn\.secondary/);
  assert.match(css, /background: #fff; color: var\(--d-ink\); border-color: transparent;/);
  assert.match(css, /--active-bg: #ffffff;/);
  assert.match(css, /--sb-bg: #07130a;/);
});
