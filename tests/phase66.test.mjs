import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const p = css.slice(css.indexOf('/* Phase 66')).replace(/\/\*[\s\S]*?\*\//g,'');
test('step numbers: no border normally, border only on hover', () => {
  // normal glass state: borderless, soft shadow only (no inset arc)
  assert.match(p, /\.step \.num\{border:none;\s*box-shadow:0 10px 22px -8px rgba\(0,0,0,\.55\);/);
  assert.doesNotMatch(p, /\.step \.num\{[^}]*inset/);
  // hover: colorful (Phase 62 var(--grad)) WITH border
  assert.match(p, /\.step:hover \.num[^{]*\{[^}]*border:1px solid rgba\(255,255,255,\.9\)\}/);
  assert.match(css, /\.step:hover \.num[^{]*\{[^}]*background:var\(--grad\)/);
});
const comp = readFileSync(new URL('../components/PricingPackages.js', import.meta.url), 'utf8');
test('pricing cards: click selects, highlight + lime button move', () => {
  assert.match(comp, /const \[selectedId, setSelectedId\] = useState\(''\)/);
  assert.match(comp, /const selected = selectedId \? p\.id === selectedId : popular/);
  assert.match(comp, /pkg-card\$\{selected \? ' pop sel' : ''\}/);
  assert.match(comp, /onClick=\{\(\) => setSelectedId\(p\.id\)\}/);
  assert.match(comp, /aria-pressed=\{selected\}/);
  assert.match(p, /\.pkg-card\{cursor:pointer\}/);
  assert.match(p, /\.pkg-card\.sel\{border:2px solid transparent;[\s\S]*?#a2f602/);
  assert.match(p, /\.pkg-card\.sel \.pkg-cta\{background:linear-gradient\(120deg,#c6ff4d,#a2f602 45%,#4caf00\);/);
});
