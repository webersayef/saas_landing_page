// Phase 35 — thank-you page redesign: confetti hero, optional
// contact line (default OFF), sandboxed custom HTML, organised
// order details and home button.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanPageSettings, DEFAULT_THANK_YOU } from '../lib/page-settings.js';
import { thankYouSummaryFor } from '../lib/checkout.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('phase35 settings: contact line default off, editable, custom HTML capped', () => {
  const d = cleanPageSettings(null);
  assert.equal(d.thankYou.title, 'ধন্যবাদ');
  assert.equal(d.thankYou.message, 'আপনার অর্ডারটি গ্রহণ করা হয়েছে।');
  assert.equal(d.thankYou.contactLineEnabled, false, 'default OFF');
  assert.equal(
    d.thankYou.contactLine,
    'ইনশাআল্লাহ, খুব শীঘ্রই আমরা আপনার সাথে যোগাযোগ করবো।',
  );
  assert.equal(d.thankYou.customHtml, '');

  const s = cleanPageSettings({
    thankYou: {
      title: 'Custom thanks',
      message: 'Custom message',
      contactLineEnabled: true,
      contactLine: 'আমরা কল করবো।',
      customHtml: `<div>${'x'.repeat(60000)}</div>`,
    },
  });
  assert.equal(s.thankYou.title, 'Custom thanks', 'custom title preserved');
  assert.equal(s.thankYou.contactLineEnabled, true);
  assert.equal(s.thankYou.contactLine, 'আমরা কল করবো।');
  assert.equal(s.thankYou.customHtml.length, 50000, 'HTML capped');

  const legacy = cleanPageSettings({
    thankYou: {
      title: 'ধন্যবাদ! আপনার অর্ডারটি সফলভাবে গৃহীত হয়েছে।',
      message: 'আমাদের টিম শীঘ্রই কল করে অর্ডারটি নিশ্চিত করবে।',
    },
  });
  assert.equal(legacy.thankYou.title, DEFAULT_THANK_YOU.title, 'old default migrated');
  assert.equal(legacy.thankYou.message, DEFAULT_THANK_YOU.message);
});

test('phase35 summary: date/customer/payment/custom fields normalised', () => {
  const summary = thankYouSummaryFor(JSON.stringify({
    slug: 'shop', orderId: 'order-123', shopName: 'Shop',
    createdAt: '2026-12-16T02:36:39.000Z',
    customerName: 'Sayaf', phone: '01741783703', address: 'Dhaka, Mirpur',
    paymentMethod: 'ক্যাশ অন ডেলিভারি',
    customFields: [{ label: 'জেলা', value: 'ঢাকা' }, { label: '', value: 'bad' }],
    items: [{ name: 'পাঞ্জাবি', variant: 'সাদা', price: 2050, quantity: 1 }],
    subtotal: 2050, deliveryCharge: 60, total: 2110, savings: 0,
    areaLabel: 'ঢাকার ভেতরে',
  }), 'shop');
  assert.equal(summary.customerName, 'Sayaf');
  assert.equal(summary.phone, '01741783703');
  assert.equal(summary.address, 'Dhaka, Mirpur');
  assert.equal(summary.createdAt, '2026-12-16T02:36:39.000Z');
  assert.deepEqual(summary.customFields, [{ label: 'জেলা', value: 'ঢাকা' }]);

  const old = thankYouSummaryFor(JSON.stringify({
    slug: 'shop', orderId: 'old-1',
    items: [{ name: 'Item', price: 100, quantity: 1 }],
    subtotal: 100, deliveryCharge: 0, total: 100,
  }), 'shop');
  assert.equal(old.paymentMethod, 'ক্যাশ অন ডেলিভারি', 'old summary still renders');
  assert.deepEqual(old.customFields, []);
});

test('phase35 UI: confetti, conditional line, sandbox HTML, details, home', () => {
  const ty = read('components/ThankYou.js');
  for (const k of [
    'ThankYouConfetti', 'ty-popper', '🎉', 'prefers-reduced-motion',
    'contactLineEnabled', 'CodeBoxSection', 'customHtml',
    'অর্ডার নম্বর', 'অর্ডারের বিবরণ', 'কাস্টমারের তথ্য',
    'হোম পেজে ফিরুন', "window.fbq('track', 'Purchase'",
  ]) assert.ok(ty.includes(k), `thank-you ${k}`);
  assert.ok(!ty.includes('cdn.jsdelivr'), 'no CDN/heavy confetti library');

  const settings = read('app/dashboard/pages/[id]/settings/page.js');
  for (const k of [
    'যোগাযোগের লাইন দেখান', 'contactLineEnabled', 'contactLine',
    'কাস্টম HTML কোড (ঐচ্ছিক)', 'customHtml', 'নিরাপদ স্যান্ডবক্সে',
  ]) assert.ok(settings.includes(k), `settings ${k}`);

  const orderRoute = read('app/api/public/order/route.js');
  for (const k of ['createdAt: order.createdAt', 'customerName: submission.customerName',
    'customFields: submission.customFields', "paymentMethod: 'ক্যাশ অন ডেলিভারি'"]) {
    assert.ok(orderRoute.includes(k), `summary ${k}`);
  }

  const css = read('app/globals.css');
  for (const k of ['.ty-hero', '.ty-confetti', '#07820b', '#f27616',
    '.ty-meta-grid', '.ty-customer-grid', '@keyframes ty-float']) {
    assert.ok(css.includes(k), `css ${k}`);
  }
});
