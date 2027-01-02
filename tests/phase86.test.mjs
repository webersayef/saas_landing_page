import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=(p)=>fs.readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
test('phase86 hero 2 buttons register colorful packages plain',()=>{
 const h=read('components/HomePage.js');
 assert.match(h,/hero-cta-color/); assert.match(h,/hero-cta-plain/);
 assert.doesNotMatch(h,/cta2\}/);
 assert.match(read('lib/home-i18n.js'),/cta1: 'ফ্রি রেজিস্ট্রেশন করুন'/);
});
test('phase86 package no fake highlight, no combined text, tick icons',()=>{
 const p=read('components/PricingPackages.js');
 assert.doesNotMatch(p,/className=\{hot|সব পেজ মিলিয়ে|all pages combined/);
 assert.match(read('app/globals.css'),/\.pkg-ic\{width:20px;height:20px;border-radius:50%/);
});
test('phase86 expiry banner only after purchase',()=>{
 assert.match(read('components/SubscriptionBanner.js'),/if \(!user\?\.modules\?\.subscription\) return null/);
});
test('phase86 mobile overflow guards',()=>{
 const g=read('app/globals.css'), d=read('app/dashboard/dashboard.css');
 assert.match(g,/\.mkt\{overflow-x:clip\}/);
 assert.match(d,/\.dash-shell\{overflow-x:clip\}/);
 assert.match(d,/pkg-fullscreen/);
 assert.match(read('components/WalletPackage.js'),/pkg-fullscreen/);
});
