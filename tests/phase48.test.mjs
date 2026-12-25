import test from 'node:test';
import assert from 'node:assert/strict';
import { otpEmailHtml } from '../lib/email-templates.js';
import { ensureCheckoutSection, hasCheckoutSection } from '../lib/page-sections.js';
import fs from 'node:fs';

test('OTP email: brand, big code, expiry, escaped name', () => {
  const h = otpEmailHtml({ name: '<b>x</b>', code: '123456', purpose: 'verify' });
  assert.match(h, /FunnelBD/); assert.match(h, /123456/);
  assert.match(h, /১০ মিনিট/); assert.match(h, /linear-gradient/);
  assert.doesNotMatch(h, /<b>x<\/b>/);
  assert.match(otpEmailHtml({ code: '999999', purpose: 'login' }), /লগইন কোড/);
});
test('attached product always gets a checkout section', () => {
  const noCheckout = [{ type: 'hero', data: { title: 'x' } }];
  const out = ensureCheckoutSection(noCheckout, true, () => false);
  assert.equal(out[out.length - 1].type, 'orderForm');
  assert.equal(ensureCheckoutSection(noCheckout, false, () => false).length, 1);
  const withCo = [...noCheckout, { type: 'orderForm', data: {} }];
  assert.equal(ensureCheckoutSection(withCo, true, () => false).length, 2);
  const hidden = [{ type: 'orderForm', hidden: true, data: {} }];
  assert.equal(hasCheckoutSection(hidden, () => false), false);
  assert.equal(ensureCheckoutSection(hidden, true, () => false).at(-1).type, 'orderForm');
});
test('dashboard package menu + trial prompt + mailer html', () => {
  assert.match(fs.readFileSync('components/DashboardNav.js', 'utf8'), /আপনার প্যাকেজ/);
  assert.match(fs.readFileSync('app/dashboard/page.js', 'utf8'), /pkg-prompt/);
  assert.match(fs.readFileSync('lib/mailer.js', 'utf8'), /html/);
  assert.match(fs.readFileSync('app/s/[slug]/page.js', 'utf8'), /ensureCheckoutSection/);
});
