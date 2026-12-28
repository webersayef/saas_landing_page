import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
test('step numbers a bit smaller: 36px circle, 16px digit', () => {
  const p = css.slice(css.indexOf('/* Phase 67'));
  assert.match(p, /\.sec-how \.step \.num\{width:36px;height:36px;font-size:16px;margin-bottom:12px\}/);
});
