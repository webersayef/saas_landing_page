import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HOME_COPY, FEATURE_EN } from '../lib/home-i18n.js';
const read=(f)=>fs.readFileSync(f,'utf8');
const keys=(o,p='')=>Object.entries(o).flatMap(([k,v])=>
  v && typeof v==='object' && !Array.isArray(v) ? keys(v,p+k+'.') : [p+k]);
test('homepage copy: BN and EN carry identical keys',()=>{
  assert.deepEqual(keys(HOME_COPY.en).sort(), keys(HOME_COPY.bn).sort());
  assert.equal(HOME_COPY.bn.faqs.length, HOME_COPY.en.faqs.length);
  assert.equal(HOME_COPY.bn.shows.length, 3);
  assert.ok(FEATURE_EN['ফেক অর্ডার সমাধান']);
});
test('homepage: dark/light + BN/EN toggles, light + Bangla default',()=>{
  const c=read('components/HomePage.js');
  assert.match(c,/useState\('light'\)/); assert.match(c,/useState\('bn'\)/);
  assert.match(c,/data-theme=\{theme\}/); assert.match(c,/mkt-lang/); assert.match(c,/mkt-theme-btn/);
  assert.match(c,/lang=\{lang\}/); // PricingPackages follows language
  assert.match(read('components/PricingPackages.js'),/lang = 'bn'/);
  assert.match(read('app/page.js'),/packages=\{settings\.packages\}/);
});
test('neon lime system in CSS, scoped to homepage',()=>{
  const css=read('app/globals.css');
  assert.match(css,/#a2f602/); assert.match(css,/\.mkt\[data-theme="dark"\]/);
  assert.match(css,/\.mkt \.pkg-card\.pop/); // dashboard pricing untouched
});
