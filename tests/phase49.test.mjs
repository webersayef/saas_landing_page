import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=(f)=>fs.readFileSync(f,'utf8');
test('ONE shared package component+data: homepage & dashboard',()=>{
  assert.match(read('app/page.js'),/packages=\{settings\.packages\}/);
  assert.match(read('components/HomePage.js'),/<PricingPackages packages=\{packages\}/);
  assert.match(read('app/dashboard/wallet/page.js'),/<PricingPackages packages=\{data\.packages/);
  assert.doesNotMatch(read('app/dashboard/wallet/page.js'),/loggedIn compact/);
  // both fed by settings.packages (Super Admin editable, single source)
  assert.match(read('lib/subscription.js'),/packages: settings\.packages/);
});
test('homepage select -> register+OTP -> payment popup -> dashboard',()=>{
  const c=read('components/PricingPackages.js');
  assert.match(c,/\/register\?next=/); assert.match(c,/dashboard\/wallet\?package=/);
  assert.match(read('components/AuthForm.js'),/safeNext\(q\.get\('next'\)\)/);
  assert.match(read('app/dashboard/wallet/page.js'),/setPopOpen\(true\)/);
  assert.match(read('app/api/payments/piprapay/return/route.js'),/\/dashboard\?payment=success/);
});
test('no paid package: page create blocked with plan prompt',()=>{
  assert.match(read('app/dashboard/pages/new/page.js'),/আপনার প্লান বেছে নিন/);
  assert.match(read('app/dashboard/page.js'),/!plan &&/);
  assert.match(read('app/api/me/[resource]/route.js'),/NO_PLAN/);
  assert.doesNotMatch(read('lib/packages.js'),/source.*trial|'trial'/);
  assert.doesNotMatch(read('lib/store.js'),/30 \* 86400000.*paidThrough|paidThrough: new Date\(Date\.now\(\) \+ 30/);
});

test('plan prompt has no instruction text', () => {
  for (const f of ['app/dashboard/page.js','app/dashboard/pages/new/page.js','app/dashboard/wallet/page.js']) {
    const s = fs.readFileSync(f,'utf8');
    assert.doesNotMatch(s, /পেমেন্ট করলেই অটো|আগে একটি প্যাকেজ নিতে হবে/);
  }
});
