import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/dashboard/dashboard.css', import.meta.url), 'utf8');
const globals = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const p73 = css.slice(css.indexOf('Phase 73'));
test('dashboard packages: no purple, lime both variants', () => {
  assert.doesNotMatch(p73, /#7c3aed|#c026d3|#5b21b6|#4c1d95|192,38,211|124,58,237/);
  assert.match(p73, /\.dash-shell \.pkg-thumb \{ background:var\(--brand-grad\)/);
  assert.match(p73, /\.dash-shell \.pkg-tag \{ background:var\(--brand-grad\); color:#071300;/);
  assert.match(p73, /\.dash-shell \.pkg-price \{ background:none;[\s\S]*?color:var\(--d-ink\);/);
  assert.match(p73, /\.dash-shell\.design-old \.pkg-price \{ background:linear-gradient\(92deg,#2f6d00,#57b800 55%,#a2f602\)/);
  assert.match(p73, /\.dash-shell \.pkg-card li\.hot \.pkg-ic \{ background:var\(--brand-grad\); color:#071300;/);
  assert.match(p73, /\.dash-shell\.design-old \.pkg-card\.pop \.pkg-cta/);
});
test('homepage package styles untouched (still .mkt scoped lime)', () => {
  assert.match(globals, /\.mkt \.pkg-thumb\{background:var\(--grad\)/);
  assert.match(globals, /\.mkt \.pkg-price\{background:linear-gradient\(92deg,#2f6d00/);
});
