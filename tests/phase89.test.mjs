import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('phase89 hero follows owner code',()=>{
 const h=read('components/HomePage.js'),g=read('app/globals.css').slice(read('app/globals.css').indexOf('Phase 89'));
 for(const x of ['hero-bg','hb1','hr2','hs1','hero-mark','<em>Landing</em>','hero-main','hero-alt']) assert.match(h,new RegExp(x));
 assert.match(g,/background-size:56px 56px/);assert.match(g,/Instrument Serif/);
 assert.match(g,/heroPulse/);assert.match(g,/heroDraw/);assert.match(g,/heroShine/);
 assert.match(g,/data-theme="dark"\] \.hero-mark/);
 assert.match(g,/@media\(max-width:640px\)[\s\S]*\.mkt-hero-btns \.btn\{flex:1 1 100%/);
 assert.match(read('lib/home-i18n.js'),/ফ্রি রেজিস্ট্রেশন করুন/);
 assert.match(read('app/layout.js'),/Instrument\+Serif:ital@1/);
 assert.match(g,/Phase 89b[\s\S]*grid-template-columns:minmax\(0,1\.02fr\) minmax\(0,\.98fr\)/);
 assert.match(g,/@media\(max-width:960px\)[\s\S]*\.hero-demo\{margin:48px auto 0\}/);
});
