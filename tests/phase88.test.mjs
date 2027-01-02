import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('phase88 tick icons lime gradient white tick',()=>{
 for(const f of ['app/globals.css','app/dashboard/dashboard.css']){
  const css=read(f).slice(read(f).indexOf('Phase 88'));
  assert.match(css,/\.pkg-ic[^{]*\{background:linear-gradient\(135deg,#c6ff3d,#62c400\);color:#fff/);
 }
});
