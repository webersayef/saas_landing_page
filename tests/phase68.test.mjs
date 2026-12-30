import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
test('steps gradient matches approved screenshot: dark centre, lime corner glow', () => {
  const p = css.slice(css.indexOf('/* Phase 68'), css.indexOf('/* Phase 75'));
  assert.match(p, /linear-gradient\(150deg,#000a01,#06240f 58%,#02140a\)/);
  assert.match(p, /rgba\(162,246,2,\.38\)/);
  assert.match(p, /rgba\(162,246,2,\.3\)/);
  assert.doesNotMatch(p, /rgba\(162,246,2,\.[6-9]/);
});
