// Phase 22 — professional pixel system (FB CAPI, confirmed-purchase
// mode, GTM, TikTok, test event) + RedX courier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {
  getMarketingSettings, cleanMarketingSettings, buildPurchaseEvent,
  phoneForHash,
} from '../lib/marketing.js';
import {
  buildRedxPayload, courierConfigured, defaultCourierProvider,
  COURIER_CREDENTIAL_KEYS,
} from '../lib/courier.js';

const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('marketing settings: defaults + whitelist clean', () => {
  // Phase 23: enable flags + data-layer switches default OFF.
  assert.deepEqual(getMarketingSettings(null), {
    facebookEnabled: false, fbDomainVerification: '', fbAccessToken: '',
    purchaseMode: 'instant', gtmEnabled: false, gtmId: '',
    gtmDataLayer: false, gtmEcommerceDataLayer: false,
    gtmOrderDataLayer: false, tiktokEnabled: false, tiktokPixelId: '',
    tiktokAccessToken: '',
  });
  const cur = { fbAccessToken: 'tok', purchaseMode: 'instant', gtmId: '', tiktokPixelId: '' };
  // blank token keeps, null clears, non-empty replaces
  assert.equal(cleanMarketingSettings({ fbAccessToken: '' }, cur).fbAccessToken, 'tok');
  assert.equal(cleanMarketingSettings({ fbAccessToken: null }, cur).fbAccessToken, '');
  assert.equal(cleanMarketingSettings({ fbAccessToken: ' new ' }, cur).fbAccessToken, 'new');
  // mode enum, GTM shape, TikTok id sanitised
  assert.equal(cleanMarketingSettings({ purchaseMode: 'confirmed' }, cur).purchaseMode, 'confirmed');
  assert.equal(cleanMarketingSettings({ purchaseMode: 'bogus' }, cur).purchaseMode, 'instant');
  assert.equal(cleanMarketingSettings({ gtmId: 'gtm-abc123' }, cur).gtmId, 'GTM-ABC123');
  assert.equal(cleanMarketingSettings({ gtmId: '"><script>' }, cur).gtmId, '');
  assert.equal(cleanMarketingSettings({ tiktokPixelId: 'C9x-_<b>' }, cur).tiktokPixelId, 'C9xb');
});

test('CAPI purchase event: hashed user data, fbp/fbc, contents', () => {
  assert.equal(phoneForHash('01712345678'), '8801712345678');
  assert.equal(phoneForHash('+880 1712-345678'), '8801712345678');
  const ev = buildPurchaseEvent({
    id: 'ord1', customerName: 'Rahim Uddin', phone: '01712345678',
    total: 1560, quantity: 2, ip: '1.2.3.4', userAgent: 'UA',
    fbp: 'fb.1.123', fbc: 'fb.1.456',
    items: [{ productId: 'p1', name: 'Hijab', quantity: 2 }],
  }, { eventId: 'fc_purchase_ord1', eventTime: 1700000000 });
  assert.equal(ev.event_name, 'Purchase');
  assert.equal(ev.event_id, 'fc_purchase_ord1');
  assert.equal(ev.event_time, 1700000000);
  assert.equal(ev.action_source, 'website');
  assert.deepEqual(ev.user_data.ph, [sha('8801712345678')]);
  assert.deepEqual(ev.user_data.fn, [sha('rahim')]);
  assert.deepEqual(ev.user_data.ln, [sha('uddin')]);
  assert.equal(ev.user_data.fbp, 'fb.1.123');
  assert.equal(ev.user_data.fbc, 'fb.1.456');
  assert.equal(ev.user_data.client_ip_address, '1.2.3.4');
  assert.equal(ev.custom_data.currency, 'BDT');
  assert.equal(ev.custom_data.value, 1560);
  assert.deepEqual(ev.custom_data.content_ids, ['p1']);
  assert.equal(ev.custom_data.num_items, 2);
});

test('token masking + settings merge wiring', () => {
  const auth = read('lib/auth-server.js');
  assert.ok(auth.includes('marketingTokenSet'));
  assert.ok(auth.includes("marketing.fbAccessToken = ''"));
  assert.ok(auth.includes("'redxToken'"));
  const route = read('app/api/me/[resource]/route.js');
  assert.ok(route.includes('cleanMarketingSettings'));
  assert.ok(route.includes("resource === 'marketing-test'"));
  assert.ok(route.includes('maybeSendConfirmedPurchase'));
});

test('confirmed mode: browser purchase off, server hook on processing', () => {
  const ty = read('components/ThankYou.js');
  assert.ok(ty.includes("purchaseMode !== 'confirmed'"));
  assert.ok(ty.includes('CompletePayment'));
  // Phase 23: GTM purchase payload is built by lib/data-layer.js and
  // only pushed while the order data layer switch is on.
  assert.ok(ty.includes('purchaseDataLayerEvent'));
  assert.ok(read('lib/data-layer.js').includes("event: 'purchase'"));
  const order = read('app/api/public/order/route.js');
  assert.ok(order.includes("cookieVal('_fbp')"));
  assert.ok(order.includes('maybeSendInstantPurchase'));
  const mkt = read('lib/marketing.js');
  assert.ok(mkt.includes('fc_purchase_${order.id}'));
  assert.ok(mkt.includes('order.purchaseSentAt'));
});

test('storefront tracking: FB + GTM + TikTok injection', () => {
  const t = read('components/StorefrontTracking.js');
  assert.ok(t.includes('connect.facebook.net'));
  assert.ok(t.includes('googletagmanager.com/gtm.js'));
  assert.ok(t.includes('analytics.tiktok.com'));
  assert.ok(read('app/s/[slug]/page.js').includes('<StorefrontTracking'));
  assert.ok(read('app/s/[slug]/thank-you/page.js').includes('<StorefrontTracking'));
});

test('RedX courier: payload, configured, default provider', () => {
  const courier = {
    redxToken: 'jwt', redxPickupStoreId: '99',
    redxDefaultAreaId: '1', redxDefaultAreaName: 'Dhaka', note: 'call first',
  };
  assert.equal(courierConfigured(courier, 'redx'), true);
  assert.equal(courierConfigured({ redxToken: 'x' }, 'redx'), false);
  assert.equal(defaultCourierProvider(courier), 'redx');
  assert.ok(COURIER_CREDENTIAL_KEYS.includes('redxToken'));
  const p = buildRedxPayload({
    id: 'ord9', customerName: 'Karim', phone: '01800000000',
    address: 'Mirpur, Dhaka', total: 999, quantity: 1,
    items: [{ name: 'Watch', quantity: 1 }],
  }, courier);
  assert.equal(p.customer_name, 'Karim');
  assert.equal(p.delivery_area_id, 1);
  assert.equal(p.delivery_area, 'Dhaka');
  assert.equal(p.pickup_store_id, 99);
  assert.equal(p.merchant_invoice_id, 'ord9');
  assert.equal(p.cash_collection_amount, 999);
  assert.equal(p.item_name, 'Watch');
  const lib = read('lib/courier.js');
  assert.ok(lib.includes("'API-ACCESS-TOKEN': `Bearer ${courier.redxToken}`"));
  assert.ok(lib.includes('openapi.redx.com.bd'));
  assert.ok(read('app/api/me/courier/route.js').includes("'redx'"));
  assert.ok(fs.existsSync(new URL('../app/dashboard/courier/redx/page.js', import.meta.url)));
});

test('SQL: phase22 order columns idempotent', () => {
  const sql = read('supabase-saas-setup.sql');
  for (const col of ['fbp', 'fbc', 'user_agent', 'purchase_sent_at', 'purchase_error']) {
    assert.ok(sql.includes(`add column if not exists ${col}`), col);
  }
});
