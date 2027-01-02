import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=(p)=>fs.readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('phase87 package markup follows owner code',()=>{
 const p=read('components/PricingPackages.js');
 assert.match(p,/pkg-deal/); assert.match(p,/pkg-glass/);
 assert.match(p,/মাসে \$\{unlimited/);
 assert.doesNotMatch(p,/সব পেজ মিলিয়ে/);
});
test('phase87 no shadow light border lime theme',()=>{
 const g=read('app/globals.css').slice(read('app/globals.css').indexOf('Phase 87'));
 const d=read('app/dashboard/dashboard.css').slice(read('app/dashboard/dashboard.css').indexOf('Phase 87'));
 for(const css of [g,d]){
  assert.match(css,/border:1px solid #e6e9e3/);
  assert.match(css,/box-shadow:none/);
  assert.match(css,/#edfdc9/);
  assert.match(css,/border:2px solid #a6f20d/);
  assert.doesNotMatch(css,/#7D3BED|#7c3aed|purple/i);
 }
 assert.match(g,/\.pkg-plan\{[^}]*text-align:center/);
 assert.match(g,/\.pkg-card li\{[^}]*border-bottom:1px solid/);
});
