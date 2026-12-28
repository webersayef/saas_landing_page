import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const phase61 = css.slice(css.indexOf('/* Phase 61'), css.indexOf('/* Phase 62')).replace(/\/\*[\s\S]*?\*\//g,'');
test('clear glass only on dark three-steps section', () => {
  assert.ok(phase61.length > 500);
  assert.match(phase61, /backdrop-filter:blur\(22px\) saturate\(180%\)/);
  assert.ok(phase61.includes('.sec-how .step'));
  // feature/package glass reverted
  assert.doesNotMatch(phase61, /\.feat|\.pkg-card|\.sec-features|\.sec-pricing/);
  // bright border + highlight + sheen
  assert.match(phase61, /border:1px solid rgba\(255,255,255,\.55\)/);
  assert.match(phase61, /inset 0 1px 0 rgba\(255,255,255,\.65\)/);
  assert.match(phase61, /\.step::before/);
  // no pink/blue/purple from the reference image
  assert.doesNotMatch(phase61, /#ec4899|#3b82f6|#7c3aed|#c026d3|pink|magenta/i);
  assert.match(phase61, /@supports not/);
});
