import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const p = css.slice(css.indexOf('/* Phase 65'), css.indexOf('/* Phase 66')).replace(/\/\*[\s\S]*?\*\//g,'');
test('phase62 design exact: only borderless glass numbers + lighter hover card border', () => {
  // Phase 61/62 gradient and card border untouched
  assert.match(css, /radial-gradient\(520px 360px at 6% 108%,rgba\(162,246,2,\.5\)/);
  assert.match(css, /linear-gradient\(150deg,#000a01,#0a2a10 58%,#02140a\)/);
  assert.match(css, /\.sec-how \.step\{position:relative;overflow:hidden;border-radius:20px;[\s\S]*?border:1px solid rgba\(255,255,255,\.55\)/);
  // the only two owner fixes
  assert.match(p, /\.step \.num\{border:none\}/);
  assert.match(p, /\.step:hover \.num[^{]*\{border:none\}/);
  assert.match(p, /\.step:hover\{border-color:rgba\(255,255,255,\.65\)\}/);
  // Phase 63/64 extra changes gone (no lift/shine/flattened border)
  assert.doesNotMatch(css, /Phase 63|Phase 64/);
  assert.doesNotMatch(p, /translateY\(-8px\)|translateX\(55%\)/);
});
