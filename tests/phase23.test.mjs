// Phase 23 — tabs + enable-first (marketing + courier), GTM data
// layer switches, and the research extras: TikTok Events API,
// domain verification, funnel events, default courier, auto-send on
// confirm, tracking links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {
  getMarketingSettings, cleanMarketingSettings, buildTikTokPurchasePayload,
} from '../lib/marketing.js';
import {
  COURIER_PROVIDERS, courierProviderEnabled, enabledCourierProviders,
  cleanCourierEnabledProviders, defaultCourierProviderFrom,
  courierAutoSendOnConfirm, courierTrackingUrl,
} from '../lib/integration-settings.js';
import {
  dataLayerFlags, pageDataLayerEvent, viewItemDataLayerEvent,
  ecommerceDataLayerEvent, purchaseDataLayerEvent, funnelEventPayload,
} from '../lib/data-layer.js';
import { storefrontMetadata } from '../lib/site-settings.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');

test('marketing enable flags: explicit wins, configured legacy inferred on', () => {
  assert.equal(getMarketingSettings({ pixelId: '123', modules: {} }).facebookEnabled, true);
  assert.equal(getMarketingSettings({
    pixelId: '123', modules: { marketing: { facebookEnabled: false } },
  }).facebookEnabled, false);
  assert.equal(getMarketingSettings({
    modules: { marketing: { gtmId: 'GTM-ABC123' } },
  }).gtmEnabled, true);
  assert.equal(getMarketingSettings({
    modules: { marketing: { gtmId: 'GTM-ABC123', gtmEnabled: false } },
  }).gtmEnabled, false);
  assert.equal(getMarketingSettings({
    modules: { marketing: { tiktokPixelId: 'C123' } },
  }).tiktokEnabled, true);
  const cur = getMarketingSettings(null);
  const cleaned = cleanMarketingSettings({
    facebookEnabled: true, gtmDataLayer: true, tiktokEnabled: 1, bogus: true,
  }, cur);
  assert.equal(cleaned.facebookEnabled, true);
  assert.equal(cleaned.gtmDataLayer, true);
  assert.equal(cleaned.tiktokEnabled, true);
  assert.equal('bogus' in cleaned, false);
});

test('domain verification: meta tag or bare code cleaned, rendered in head', () => {
  const cur = getMarketingSettings(null);
  assert.equal(cleanMarketingSettings({
    fbDomainVerification: '<meta name="facebook-domain-verification" content="abc123XYZ" />',
  }, cur).fbDomainVerification, 'abc123XYZ');
  assert.equal(cleanMarketingSettings({
    fbDomainVerification: '"><script>alert(1)</script>',
  }, cur).fbDomainVerification, '');
  const meta = storefrontMetadata(
    { title: 'Shop' },
    { modules: { marketing: { fbDomainVerification: 'abc123XYZ' } } },
  );
  assert.equal(meta.other['facebook-domain-verification'], 'abc123XYZ');
  const bad = storefrontMetadata(
    { title: 'Shop' },
    { modules: { marketing: { fbDomainVerification: '"><script>' } } },
  );
  assert.equal(bad.other, undefined);
});

test('tiktok token: blank keeps, null clears; payload hashed + dedupe id', () => {
  const cur = { ...getMarketingSettings(null), tiktokAccessToken: 'tok' };
  assert.equal(cleanMarketingSettings({ tiktokAccessToken: '' }, cur).tiktokAccessToken, 'tok');
  assert.equal(cleanMarketingSettings({ tiktokAccessToken: null }, cur).tiktokAccessToken, '');
  const payload = buildTikTokPurchasePayload(
    { tiktokPixelId: 'C123' },
    {
      id: 'ord9', phone: '01712345678', total: 1250, quantity: 1,
      ip: '1.2.3.4', userAgent: 'UA',
      items: [{ productId: 'p1', name: 'Hijab', quantity: 1, unitPrice: 1250 }],
    },
    { testEventCode: 'TEST1' },
  );
  assert.equal(payload.event_source_id, 'C123');
  assert.equal(payload.test_event_code, 'TEST1');
  assert.equal(payload.data[0].event, 'CompletePayment');
  assert.equal(payload.data[0].event_id, 'fc_purchase_ord9');
  assert.equal(payload.data[0].user.phone, sha('+8801712345678'));
  assert.equal(payload.data[0].properties.currency, 'BDT');
  assert.equal(payload.data[0].properties.value, 1250);
  const auth = read('lib/auth-server.js');
  assert.ok(auth.includes('tiktokTokenSet'));
  assert.ok(auth.includes("marketing.tiktokAccessToken = ''"));
});

test('gtm data layer flags: master gates sub-switches, all default off', () => {
  assert.deepEqual(dataLayerFlags(null), { master: false, ecommerce: false, order: false });
  assert.deepEqual(dataLayerFlags({
    gtmEnabled: true, gtmDataLayer: false,
    gtmEcommerceDataLayer: true, gtmOrderDataLayer: true,
  }), { master: false, ecommerce: false, order: false });
  assert.deepEqual(dataLayerFlags({
    gtmEnabled: true, gtmDataLayer: true,
    gtmEcommerceDataLayer: true, gtmOrderDataLayer: false,
  }), { master: true, ecommerce: true, order: false });
  assert.deepEqual(dataLayerFlags({
    gtmEnabled: false, gtmDataLayer: true,
    gtmEcommerceDataLayer: true, gtmOrderDataLayer: true,
  }), { master: false, ecommerce: false, order: false });
});

test('data layer events: page/view/add/purchase carry items+value, no PII', () => {
  const page = pageDataLayerEvent({
    page: { title: 'Hijab', slug: 'hijab' }, shopName: 'My Shop',
  });
  assert.equal(page.event, 'page_view');
  assert.equal(page.page.slug, 'hijab');
  const view = viewItemDataLayerEvent([{ id: 'p1', name: 'Hijab', price: 1250 }]);
  assert.equal(view.event, 'view_item');
  assert.equal(view.ecommerce.currency, 'BDT');
  assert.equal(view.ecommerce.items[0].item_id, 'p1');
  const add = ecommerceDataLayerEvent('add_to_cart', [{
    product: { id: 'p1', name: 'Hijab' }, quantity: 2, unitPrice: 1250,
    variants: { Size: 'L' },
  }]);
  assert.equal(add.ecommerce.value, 2500);
  assert.ok(add.ecommerce.items[0].item_variant.includes('Size: L'));
  const purchase = purchaseDataLayerEvent({
    orderId: 'ord1', total: 1310, subtotal: 1250, deliveryCharge: 60,
    items: [{ productId: 'p1', name: 'Hijab', quantity: 1, price: 1250 }],
  });
  assert.equal(purchase.event, 'purchase');
  assert.equal(purchase.ecommerce.transaction_id, 'ord1');
  assert.equal(purchase.order.delivery_charge, 60);
  assert.ok(!JSON.stringify(purchase).includes('017'));
});

test('funnel payload: ViewContent/AddToCart/InitiateCheckout shape', () => {
  const payload = funnelEventPayload([
    { id: 'p1', name: 'Hijab', price: 1250, quantity: 2 },
  ]);
  assert.deepEqual(payload.content_ids, ['p1']);
  assert.equal(payload.value, 2500);
  assert.equal(payload.currency, 'BDT');
  assert.equal(payload.num_items, 2);
  const tracking = read('components/StorefrontTracking.js');
  assert.ok(tracking.includes("fbq('track','ViewContent'"));
  assert.ok(tracking.includes("ttq.track('ViewContent'"));
  const form = read('components/OrderForm.js');
  assert.ok(form.includes("pushFunnelEvents('add_to_cart'"));
  assert.ok(form.includes("pushFunnelEvents('begin_checkout'"));
});

test('courier enable: explicit wins, legacy configured inferred, options filtered', () => {
  const ready = { steadfastApiKey: 'k', steadfastSecret: 's' };
  assert.equal(courierProviderEnabled(ready, 'steadfast'), true);
  assert.equal(courierProviderEnabled(
    { ...ready, enabledProviders: { steadfast: false } }, 'steadfast',
  ), false);
  assert.equal(courierProviderEnabled({}, 'redx'), false);
  const courier = {
    ...ready,
    pathaoClientId: 'c', pathaoSecret: 's', pathaoStoreId: '1',
    enabledProviders: { pathao: false },
  };
  assert.deepEqual(
    enabledCourierProviders(courier).map((p) => p.id), ['steadfast'],
  );
  // client-side masked secrets answered by courierSet
  assert.deepEqual(
    enabledCourierProviders(
      { pathaoStoreId: '1' },
      { pathaoClientId: true, pathaoSecret: true },
    ).map((p) => p.id),
    ['pathao'],
  );
  assert.deepEqual(
    cleanCourierEnabledProviders({ redx: true, bogus: true }, { steadfast: true }),
    { steadfast: true, redx: true },
  );
  assert.equal(COURIER_PROVIDERS.length, 5); // Phase 41: +CarryBee +Paperfly
});

test('default courier + auto-send + tracking links', () => {
  const courier = {
    steadfastApiKey: 'k', steadfastSecret: 's',
    redxToken: 't', redxPickupStoreId: '1', redxDefaultAreaId: '2',
    defaultProvider: 'redx', autoSendOnConfirm: true,
  };
  assert.equal(defaultCourierProviderFrom(courier), 'redx');
  assert.equal(defaultCourierProviderFrom({
    ...courier, enabledProviders: { redx: false },
  }), 'steadfast');
  assert.equal(defaultCourierProviderFrom({}), '');
  assert.equal(courierAutoSendOnConfirm(courier), true);
  assert.equal(courierAutoSendOnConfirm({}), false);
  assert.equal(
    courierTrackingUrl('steadfast', 'ABC 1'),
    'https://steadfast.com.bd/track/consignment/ABC%201',
  );
  assert.ok(courierTrackingUrl('pathao', 'PA1', '01712345678')
    .includes('merchant.pathao.com/tracking?consignment_id=PA1'));
  assert.equal(courierTrackingUrl('redx', 'RX1'), '');
  const route = read('app/api/me/[resource]/route.js');
  assert.ok(route.includes('maybeAutoSendCourier'));
  assert.ok(route.includes("'defaultProvider' in body.courier"));
});

test('tab UIs: enable-first, save at bottom, deep links, no hub', () => {
  const marketing = read('app/dashboard/marketing/page.js');
  for (const needle of [
    'IntegrationTabs', 'Facebook Pixel চালু করুন',
    'Google Tag Manager চালু করুন', 'TikTok Pixel চালু করুন',
    'Enable Data Layer', 'E-commerce Data Layer', 'Order Data Layer',
    'ডোমেইন ভেরিফিকেশন', 'tiktokAccessToken',
  ]) {
    assert.ok(marketing.includes(needle), `marketing missing ${needle}`);
  }
  const courier = read('app/dashboard/courier/page.js');
  for (const needle of [
    'IntegrationTabs', 'এই কুরিয়ার চালু করুন', 'ডিফল্ট কুরিয়ার',
    'কনফার্ম হলেই অটো কুরিয়ারে পাঠান', 'COURIER_PROVIDERS',
  ]) {
    assert.ok(courier.includes(needle), `courier missing ${needle}`);
  }
  for (const p of ['steadfast', 'pathao', 'redx']) {
    assert.ok(read(`app/dashboard/courier/${p}/page.js`)
      .includes(`/dashboard/courier?tab=${p}`));
  }
  const nav = read('components/DashboardNav.js');
  assert.ok(!nav.includes('কুরিয়ার হাব'));
  assert.ok(nav.includes('/dashboard/courier?tab=redx'));
  assert.ok(nav.includes('/dashboard/marketing?tab=tiktok'));
  const orders = read('app/dashboard/orders/page.js');
  assert.ok(orders.includes('enabledCourierProviders'));
  assert.ok(!orders.includes('<option value="steadfast">'));
  const css = read('app/dashboard/dashboard.css');
  for (const needle of ['.integration-tabs', '.enable-switch', '.tab-state-badge']) {
    assert.ok(css.includes(needle), `css missing ${needle}`);
  }
});
