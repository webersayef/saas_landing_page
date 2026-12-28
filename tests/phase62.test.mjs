import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const phase62 = css.slice(css.indexOf('/* Phase 62')).replace(/\/\*[\s\S]*?\*\//g,'');
test('step numbers glass at rest, lime gradient on hover', () => {
  assert.ok(phase62.length > 300);
  // glass circle at rest: transparent gradient + blur + bright border + soft shadow
  assert.match(phase62, /\.sec-how \.step \.num\{/);
  assert.match(phase62, /backdrop-filter:blur\(14px\) saturate\(170%\)/);
  assert.match(phase62, /border:1px solid rgba\(255,255,255,\.6\)/);
  assert.match(phase62, /box-shadow:0 10px 22px/);
  // hover (card or number) turns colorful lime gradient, dark text
  assert.match(phase62, /\.step:hover \.num/);
  assert.match(phase62, /background:var\(--grad\);color:#071300/);
  // smooth transition + reduced motion respected
  assert.match(phase62, /transition:background \.35s/);
  assert.match(phase62, /prefers-reduced-motion:reduce/);
  // no pink/blue/purple
  assert.doesNotMatch(phase62, /#ec4899|#3b82f6|#7c3aed|#c026d3|pink|magenta/i);
});
