import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('package CTA one click to checkout',()=>{const s=read('components/PricingPackages.js');assert.match(s,/\/checkout\?package=/);assert.match(s,/stopPropagation/);});
test('checkout register redirect and order',()=>{assert.match(read('app/checkout/page.js'),/register\?next=/);const c=read('components/PackageCheckout.js');assert.match(c,/অর্ডার সারাংশ/);assert.match(c,/pkg-select-arrow/);assert.match(c,/piprapay\/create/);});
test('packages full screen nav',()=>{assert.match(read('components/DashboardNav.js'),/href: '\/packages'/);assert.match(read('app/packages/page.js'),/packages-fullpage/);assert.doesNotMatch(read('app/packages/page.js'),/DashboardNav/);});
