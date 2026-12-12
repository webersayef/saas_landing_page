// Professional pixel system (Phase 22) — Facebook Pixel + Conversions
// API, GTM, TikTok, and the owner's optional "Purchase only when the
// order is confirmed" mode (ported from his WordPress snippet: browser
// Purchase OFF, _fbp/_fbc saved with the order, server CAPI Purchase
// with hashed customer data when the seller confirms, once only).
//
// Settings live in modules.marketing (jsonb — no SQL for settings):
//   { facebookEnabled, fbAccessToken,
//     purchaseMode: 'instant'|'confirmed',
//     gtmEnabled, gtmId, gtmDataLayer, gtmEcommerceDataLayer,
//     gtmOrderDataLayer, tiktokEnabled, tiktokPixelId }
// Phase 23 enable-first tabs: an explicit boolean wins. Records from
// before Phase 23 have no flag, so a configured integration is
// inferred ON (existing tenants keep tracking); an unconfigured one
// stays OFF until the seller enables it. GTM data-layer switches are
// new, so they default OFF until explicitly enabled.
// The access token is a SECRET: masked in API responses (auth-server),
// empty submitted value = keep existing, explicit null = clear (the
// courier/Telegram pattern). Pixel ID stays on user.pixelId as before.
//
// SERVER-SIDE ONLY (token handling + CAPI sends) — never import from
// client code. Base URL env-overridable for tests:
//   META_GRAPH_BASE_URL (default https://graph.facebook.com/v24.0)
import crypto from 'node:crypto';
import { updateOrderForUser } from './store.js';

const FETCH_TIMEOUT = 15000;

export const PURCHASE_MODES = ['instant', 'confirmed'];

export function getMarketingSettings(user) {
  const m = (user && user.modules && user.modules.marketing) || {};
  const gtmId = typeof m.gtmId === 'string' ? m.gtmId : '';
  const tiktokPixelId = typeof m.tiktokPixelId === 'string' ? m.tiktokPixelId : '';
  const flag = (value, inferred) => (typeof value === 'boolean' ? value : inferred);
  return {
    facebookEnabled: flag(m.facebookEnabled, Boolean(user && user.pixelId)),
    // Phase 23 research: Meta domain-verification meta-tag content.
    fbDomainVerification: typeof m.fbDomainVerification === 'string' ? m.fbDomainVerification : '',
    fbAccessToken: typeof m.fbAccessToken === 'string' ? m.fbAccessToken : '',
    purchaseMode: PURCHASE_MODES.includes(m.purchaseMode) ? m.purchaseMode : 'instant',
    gtmEnabled: flag(m.gtmEnabled, Boolean(gtmId)),
    gtmId,
    gtmDataLayer: m.gtmDataLayer === true,
    gtmEcommerceDataLayer: m.gtmEcommerceDataLayer === true,
    gtmOrderDataLayer: m.gtmOrderDataLayer === true,
    tiktokEnabled: flag(m.tiktokEnabled, Boolean(tiktokPixelId)),
    tiktokPixelId,
    // Phase 23 research: TikTok Events API access token.
    tiktokAccessToken: typeof m.tiktokAccessToken === 'string' ? m.tiktokAccessToken : '',
  };
}

// Whitelist-clean a marketing settings patch against the existing
// record. Token: blank/undefined keeps, null clears, non-empty sets.
export function cleanMarketingSettings(input, existing) {
  const cur = existing || getMarketingSettings(null);
  const next = { ...cur };
  if (!input || typeof input !== 'object') return next;
  if ('fbAccessToken' in input) {
    if (input.fbAccessToken === null) next.fbAccessToken = '';
    else if (String(input.fbAccessToken || '').trim()) {
      next.fbAccessToken = String(input.fbAccessToken).trim().slice(0, 500);
    }
  }
  for (const k of [
    'facebookEnabled', 'gtmEnabled', 'gtmDataLayer',
    'gtmEcommerceDataLayer', 'gtmOrderDataLayer', 'tiktokEnabled',
  ]) {
    if (k in input) next[k] = Boolean(input[k]);
  }
  if ('purchaseMode' in input) {
    next.purchaseMode = PURCHASE_MODES.includes(input.purchaseMode)
      ? input.purchaseMode : 'instant';
  }
  if ('gtmId' in input) {
    const g = String(input.gtmId || '').trim().toUpperCase().slice(0, 32);
    next.gtmId = /^GTM-[A-Z0-9]+$/.test(g) ? g : '';
  }
  if ('tiktokPixelId' in input) {
    next.tiktokPixelId = String(input.tiktokPixelId || '')
      .replace(/[^A-Za-z0-9]/g, '').slice(0, 64);
  }
  if ('fbDomainVerification' in input) {
    // Accept the bare content value OR the whole meta tag Meta gives.
    let raw = String(input.fbDomainVerification || '').trim();
    const tag = raw.match(/content\s*=\s*["']([^"']+)["']/i);
    if (tag) raw = tag[1];
    next.fbDomainVerification = /^[A-Za-z0-9._-]{4,200}$/.test(raw) ? raw : '';
  }
  if ('tiktokAccessToken' in input) {
    if (input.tiktokAccessToken === null) next.tiktokAccessToken = '';
    else if (String(input.tiktokAccessToken || '').trim()) {
      next.tiktokAccessToken = String(input.tiktokAccessToken).trim().slice(0, 500);
    }
  }
  return next;
}

/* ---------------- CAPI event building (pure, unit-tested) ---------------- */

const sha256 = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');

// Owner's phone rule: 01XXXXXXXXX → 8801XXXXXXXXX before hashing.
export function phoneForHash(phone) {
  let p = String(phone || '').replace(/\D+/g, '');
  if (p.length === 11 && p.startsWith('01')) p = '88' + p;
  return p;
}

export function buildPurchaseEvent(order, { eventId, eventTime } = {}) {
  const userData = {};
  const phone = phoneForHash(order.phone);
  if (phone) userData.ph = [sha256(phone)];
  const name = String(order.customerName || '').trim().toLowerCase();
  if (name) {
    const parts = name.split(/\s+/);
    userData.fn = [sha256(parts[0])];
    if (parts.length > 1) userData.ln = [sha256(parts.slice(1).join(' '))];
  }
  if (order.ip) userData.client_ip_address = order.ip;
  if (order.userAgent) userData.client_user_agent = order.userAgent;
  if (order.fbp) userData.fbp = order.fbp;
  if (order.fbc) userData.fbc = order.fbc;

  const items = Array.isArray(order.items) ? order.items : [];
  const contents = items.map((it) => ({
    id: String(it.productId || it.name || ''),
    quantity: Number(it.quantity) || 1,
  })).filter((c) => c.id);
  const numItems = contents.reduce((s, c) => s + c.quantity, 0)
    || Number(order.quantity) || 1;

  return {
    event_name: 'Purchase',
    event_time: eventTime || Math.floor(Date.now() / 1000),
    event_id: eventId || String(order.id),
    action_source: 'website',
    user_data: userData,
    custom_data: {
      currency: 'BDT',
      value: Number(order.total) || 0,
      order_id: String(order.id),
      content_type: 'product',
      content_ids: contents.map((c) => c.id),
      contents,
      num_items: numItems,
    },
  };
}

async function postCapi(pixelId, token, event, testEventCode) {
  const base = (process.env.META_GRAPH_BASE_URL || 'https://graph.facebook.com/v24.0')
    .replace(/\/+$/, '');
  const body = { data: [event] };
  if (testEventCode) body.test_event_code = String(testEventCode).slice(0, 64);
  const res = await fetch(`${base}/${encodeURIComponent(pixelId)}/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, access_token: token }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
  });
  const text = await res.text().catch(() => '');
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-JSON error body */ }
  if (!res.ok) {
    const msg = json?.error?.message || `Meta উত্তর দিয়েছে ${res.status}: ${text.slice(0, 200)}`;
    throw new Error(String(msg));
  }
  return json;
}

// Send the CAPI Purchase for an order and stamp the once-only flag.
// Never throws into checkout/status flows: failures land on
// order.purchaseError and the flag stays unset so a later confirm
// can retry. Returns { sent, skipped?, error? }.
export async function sendCapiPurchase(user, order, { eventId } = {}) {
  const m = getMarketingSettings(user);
  const pixelId = String(user?.pixelId || '').replace(/[^0-9]/g, '');
  if (!m.facebookEnabled) return { sent: false, skipped: 'facebook-disabled' };
  if (!pixelId || !m.fbAccessToken) return { sent: false, skipped: 'not-configured' };
  if (order.purchaseSentAt) return { sent: false, skipped: 'already-sent' };
  try {
    await postCapi(pixelId, m.fbAccessToken, buildPurchaseEvent(order, { eventId }));
    await updateOrderForUser(order.id, order.userId, {
      purchaseSentAt: new Date().toISOString(), purchaseError: null,
    }).catch(() => {});
    return { sent: true };
  } catch (err) {
    const message = (err && err.message) || 'CAPI Purchase পাঠানো যায়নি।';
    await updateOrderForUser(order.id, order.userId, {
      purchaseError: String(message).slice(0, 500),
    }).catch(() => {});
    return { sent: false, error: message };
  }
}

// Instant mode: CAPI twin of the thank-you browser Purchase — SAME
// event_id (the order id) so Meta deduplicates browser + server.
/* ---------------- TikTok Events API (Phase 23 research) ----------------
   Server CompletePayment twin of the browser event: same purchase
   mode + event_id dedupe discipline as Meta CAPI, so a confirmed-only
   shop also gets a confirmed-only TikTok conversion. */

function tiktokEventsUrl() {
  return process.env.TIKTOK_EVENTS_BASE_URL
    || 'https://business-api.tiktok.com/open_api/v1.3/event/track/';
}

export function buildTikTokPurchasePayload(settings, order, { eventId, testEventCode } = {}) {
  const items = Array.isArray(order.items) && order.items.length ? order.items : null;
  const contents = items
    ? items.map((it) => ({
      content_id: String(it.productId || ''),
      content_type: 'product',
      content_name: it.title || '',
      quantity: Number(it.quantity) || 1,
      price: Number(it.unitPrice) || 0,
    }))
    : [{ content_id: String(order.productId || ''), content_type: 'product', quantity: Number(order.quantity) || 1 }];
  const phone = phoneForHash(order.phone);
  const user = {};
  if (phone) user.phone = sha256(`+${phone}`);
  if (order.ip) user.ip = order.ip;
  if (order.userAgent) user.user_agent = order.userAgent;
  const payload = {
    event_source: 'web',
    event_source_id: settings.tiktokPixelId,
    data: [{
      event: 'CompletePayment',
      event_time: Math.floor(Date.now() / 1000),
      event_id: eventId || `fc_purchase_${order.id}`,
      user,
      properties: {
        currency: 'BDT',
        value: Number(order.total) || 0,
        content_type: 'product',
        contents,
        quantity: Number(order.quantity) || 1,
      },
    }],
  };
  if (testEventCode) payload.test_event_code = String(testEventCode).trim();
  return payload;
}

export async function sendTikTokPurchase(user, order, { testEventCode, eventId } = {}) {
  const settings = getMarketingSettings(user);
  if (!settings.tiktokEnabled) return { skipped: 'tiktok-disabled' };
  if (!settings.tiktokPixelId || !settings.tiktokAccessToken) {
    return { skipped: 'not-configured' };
  }
  if (!testEventCode && order.tiktokPurchaseSentAt) return { skipped: 'already-sent' };
  const res = await fetch(tiktokEventsUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Access-Token': settings.tiktokAccessToken,
    },
    body: JSON.stringify(buildTikTokPurchasePayload(settings, order, { testEventCode, eventId })),
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || (body && body.code !== undefined && body.code !== 0)) {
    throw new Error(`TikTok Events API ${res.status}: ${body?.message || 'ব্যর্থ'}`);
  }
  if (!testEventCode) {
    await updateOrderForUser(order.id, user.id, {
      tiktokPurchaseSentAt: new Date().toISOString(), tiktokPurchaseError: null,
    }).catch(() => {});
  }
  return { sent: true };
}

export async function sendTikTokTestEvent(user, testEventCode) {
  const settings = getMarketingSettings(user);
  if (!settings.tiktokEnabled) {
    throw new Error('আগে TikTok Pixel চালু করে সেভ করুন।');
  }
  if (!settings.tiktokPixelId || !settings.tiktokAccessToken) {
    throw new Error('TikTok Pixel ID ও Events API Access Token সেভ করুন আগে।');
  }
  if (!String(testEventCode || '').trim()) {
    throw new Error('TikTok Events Manager-এর Test Event Code দিন।');
  }
  const fakeOrder = {
    id: 'test', total: 100, quantity: 1, productId: 'test-product',
    customerName: 'Test', phone: '01700000000', items: null,
  };
  return sendTikTokPurchase(user, fakeOrder, { testEventCode });
}

export async function maybeSendInstantPurchase(user, order) {
  if (getMarketingSettings(user).purchaseMode !== 'instant') {
    return { sent: false, skipped: 'confirmed-mode' };
  }
  const fb = await sendCapiPurchase(user, order, { eventId: String(order.id) });
  const tt = await sendTikTokPurchase(user, order, { eventId: String(order.id) })
    .catch(async (e) => {
      await updateOrderForUser(order.id, user.id, {
        tiktokPurchaseError: String(e.message || e).slice(0, 500),
      }).catch(() => {});
      return { skipped: 'error' };
    });
  return { fb, tt };
}

// Confirmed mode (owner's WordPress logic): browser Purchase is OFF;
// when the seller first confirms (order reaches processing) the
// server sends Purchase once, stable event_id fc_purchase_<orderId>.
export async function maybeSendConfirmedPurchase(user, order) {
  if (getMarketingSettings(user).purchaseMode !== 'confirmed') {
    return { sent: false, skipped: 'instant-mode' };
  }
  const fb = await sendCapiPurchase(user, order, { eventId: `fc_purchase_${order.id}` });
  const tt = await sendTikTokPurchase(user, order, { eventId: `fc_purchase_${order.id}` })
    .catch(async (e) => {
      await updateOrderForUser(order.id, user.id, {
        tiktokPurchaseError: String(e.message || e).slice(0, 500),
      }).catch(() => {});
      return { skipped: 'error' };
    });
  return { fb, tt };
}

// Dashboard "টেস্ট ইভেন্ট পাঠান": a test Purchase carrying Meta's
// test_event_code so the seller sees it in Events Manager → Test
// Events. Throws with a Bangla message on failure (UI shows it).
export async function sendCapiTestEvent(user, testEventCode) {
  const m = getMarketingSettings(user);
  const pixelId = String(user?.pixelId || '').replace(/[^0-9]/g, '');
  if (!m.facebookEnabled) throw new Error('আগে Facebook Pixel চালু করে সেভ করুন।');
  if (!pixelId) throw new Error('আগে ফেসবুক পিক্সেল আইডি বসিয়ে সেভ করুন।');
  if (!m.fbAccessToken) throw new Error('আগে Access Token বসিয়ে সেভ করুন।');
  if (!String(testEventCode || '').trim()) {
    throw new Error('Meta Events Manager-এর Test Events থেকে টেস্ট কোডটি বসান।');
  }
  const event = buildPurchaseEvent(
    { id: 'test', customerName: 'Test Customer', phone: '01700000000', total: 1, quantity: 1, items: [] },
    { eventId: `test_${Date.now()}` },
  );
  await postCapi(pixelId, m.fbAccessToken, event, String(testEventCode).trim());
  return { ok: true };
}
