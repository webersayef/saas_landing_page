// Courier integrations (Phase 6A — ported nearly as-is from
// nextjs-landing-demo's lib/courier.js, adapted to multi-tenancy).
//
// DIFFERENCES FROM THE DEMO:
//   • Credentials/defaults come from the TENANT's user record
//     (`user.courier` JSON), never from a global settings row — one
//     tenant's keys can never send another tenant's parcels.
//   • Order fields are the SaaS camelCase shape (customerName, items…).
//   • Write-back goes through the tenant-scoped store function
//     updateOrderForUser(id, userId, …).
//
// Credentials are SERVER-SIDE ONLY — nothing here may be imported by
// client code. Base URLs are env-overridable for tests:
//   STEADFAST_BASE_URL  (default https://portal.packzy.com/api/v1)
//   PATHAO_BASE_URL     (default https://api-hermes.pathao.com)
//
// sendOrderToCourier() performs the API call AND writes the outcome
// back to the order (courierProvider / courierConsignmentId /
// courierStatus / courierError). It never touches the order's own
// status — the human still moves the order when ready.

import { updateOrderForUser } from './store.js';
import { markOrderCounted } from './subscription.js';
import {
  courierCredentialsReady, courierProviderEnabled,
  defaultCourierProviderFrom, courierAutoSendOnConfirm,
} from './integration-settings.js';

export { COURIER_PROVIDERS, COURIER_PROVIDER_IDS } from './integration-settings.js';

const FETCH_TIMEOUT = 15000;

// User-record `courier` keys that are credentials: the settings API
// masks these in responses and treats an empty submitted value as
// "keep the existing one" (see lib/auth-server.js + /api/me/settings).
export const COURIER_CREDENTIAL_KEYS = [
  'steadfastApiKey', 'steadfastSecret', 'pathaoClientId', 'pathaoSecret',
  'redxToken', 'carrybeeClientId', 'carrybeeClientSecret',
  'carrybeeClientContext', 'paperflyPassword', 'paperflyKey',
];

// Ready to send = enabled in its tab (Phase 23) AND credentials /
// defaults complete. Pre-Phase-23 records have no enable flag; a
// fully configured courier is inferred enabled so existing tenants
// keep sending (see lib/integration-settings.js).
export function courierConfigured(courier, provider) {
  return courierProviderEnabled(courier, provider)
    && courierCredentialsReady(courier, provider);
}

// Which provider the UI/API should preselect: the first enabled +
// ready provider, or '' when none is (the order UI then shows a
// setup hint instead of a send control).
export function defaultCourierProvider(courier) {
  return defaultCourierProviderFrom(courier);
}

async function readJson(res) {
  const text = await res.text().catch(() => '');
  try {
    return { json: JSON.parse(text), text };
  } catch {
    return { json: null, text };
  }
}

/* ---------------- payload builders (pure, unit-tested) ---------------- */

export function buildSteadfastPayload(order) {
  return {
    invoice: String(order.id),
    recipient_name: order.customerName,
    recipient_phone: order.phone,
    recipient_address: order.address,
    cod_amount: Number(order.total) || 0,
    note: (Array.isArray(order.items) && order.items[0]?.name) || '',
  };
}

export function buildPathaoPayload(order, courier) {
  const idOrUndef = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : v || undefined;
  };
  return {
    store_id: Number(courier.pathaoStoreId) || courier.pathaoStoreId,
    merchant_order_id: String(order.id),
    recipient_name: order.customerName,
    recipient_phone: order.phone,
    recipient_address: order.address,
    recipient_city: idOrUndef(courier.pathaoDefaultCityId),
    recipient_zone: idOrUndef(courier.pathaoDefaultZoneId),
    recipient_area: idOrUndef(courier.pathaoDefaultAreaId),
    delivery_type: 48,
    item_type: 2,
    special_instruction: courier.note || '',
    item_quantity: Number(order.quantity) || 1,
    item_weight: 0.5,
    amount_to_collect: Number(order.total) || 0,
  };
}

/* ---------------- Steadfast (portal.packzy.com) ---------------- */

export async function sendToSteadfast(order, courier) {
  const base = (process.env.STEADFAST_BASE_URL || 'https://portal.packzy.com/api/v1').replace(/\/+$/, '');
  const res = await fetch(`${base}/create_order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Api-Key': courier.steadfastApiKey,
      'Secret-Key': courier.steadfastSecret,
    },
    body: JSON.stringify(buildSteadfastPayload(order)),
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
  });
  const { json, text } = await readJson(res);
  const consignmentId =
    json?.consignment?.consignment_id ??
    json?.consignment_id ??
    json?.data?.consignment_id ??
    null;
  if (!res.ok || !consignmentId) {
    const msg =
      json?.message ||
      json?.error ||
      `Steadfast উত্তর দিয়েছে ${res.status}: ${text.slice(0, 200)}`;
    throw new Error(String(msg));
  }
  return { consignmentId: String(consignmentId) };
}

/* ---------------- Pathao (api-hermes.pathao.com) ---------------- */

async function pathaoToken(courier, base) {
  const res = await fetch(`${base}/aladdin/api/v1/issue-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: courier.pathaoClientId,
      client_secret: courier.pathaoSecret,
      grant_type: 'client_credentials',
    }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
  });
  const { json, text } = await readJson(res);
  if (!res.ok || !json?.access_token) {
    const msg = json?.message || `Pathao টোকেন পাওয়া যায়নি (${res.status}): ${text.slice(0, 200)}`;
    throw new Error(String(msg));
  }
  return json.access_token;
}

export async function sendToPathao(order, courier) {
  const base = (process.env.PATHAO_BASE_URL || 'https://api-hermes.pathao.com').replace(/\/+$/, '');
  const token = await pathaoToken(courier, base);
  const res = await fetch(`${base}/aladdin/api/v1/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(buildPathaoPayload(order, courier)),
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
  });
  const { json, text } = await readJson(res);
  const consignmentId =
    json?.data?.consignment_id ?? json?.consignment_id ?? null;
  if (!res.ok || !consignmentId) {
    const msg =
      json?.message ||
      json?.error?.message ||
      `Pathao উত্তর দিয়েছে ${res.status}: ${text.slice(0, 200)}`;
    throw new Error(String(msg));
  }
  return { consignmentId: String(consignmentId) };
}

/* ---------------- RedX (openapi.redx.com.bd) ---------------- */
// Phase 22: RedX OpenAPI — one JWT token from the merchant panel's
// Developer/API section, sent as `API-ACCESS-TOKEN: Bearer <jwt>`.
// Base env-overridable for tests: REDX_BASE_URL
// (default https://openapi.redx.com.bd/v1.0.0-beta; sandbox is
// https://sandbox.redx.com.bd/v1.0.0-beta).

export function buildRedxPayload(order, courier) {
  const areaId = Number(courier.redxDefaultAreaId);
  const storeId = Number(courier.redxPickupStoreId);
  return {
    customer_name: order.customerName,
    customer_phone: order.phone,
    delivery_area: courier.redxDefaultAreaName || '',
    delivery_area_id: Number.isFinite(areaId) && areaId > 0 ? areaId : courier.redxDefaultAreaId,
    customer_address: order.address,
    merchant_invoice_id: String(order.id),
    cash_collection_amount: Number(order.total) || 0,
    parcel_weight: 1,
    value: Number(order.total) || 0,
    pickup_store_id: Number.isFinite(storeId) && storeId > 0 ? storeId : courier.redxPickupStoreId,
    instruction: courier.note || '',
    item_name: (Array.isArray(order.items) && order.items[0]?.name) || '',
    item_quantity: Number(order.quantity) || 1,
  };
}

export async function sendToRedx(order, courier) {
  const base = (process.env.REDX_BASE_URL || 'https://openapi.redx.com.bd/v1.0.0-beta')
    .replace(/\/+$/, '');
  const res = await fetch(`${base}/parcel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'API-ACCESS-TOKEN': `Bearer ${courier.redxToken}`,
    },
    body: JSON.stringify(buildRedxPayload(order, courier)),
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
  });
  const { json, text } = await readJson(res);
  const consignmentId =
    json?.tracking_id ??
    json?.data?.tracking_id ??
    json?.parcel?.tracking_id ??
    json?.trackingId ??
    null;
  if (!res.ok || !consignmentId) {
    const msg =
      json?.message ||
      json?.error?.message ||
      `RedX উত্তর দিয়েছে ${res.status}: ${text.slice(0, 200)}`;
    throw new Error(String(msg));
  }
  return { consignmentId: String(consignmentId) };
}

/* ---------------- CarryBee (developers.carrybee.com) ---------------- */
// Phase 41: merchant API gated behind Client ID/Secret/Context +
// Store ID from the CarryBee panel (no public docs). Payload follows
// the shape third-party BD integrations use; UNVERIFIED against a
// real account — errors surface on the order like other providers.
// Base env-overridable: CARRYBEE_BASE_URL
// (default https://developers.carrybee.com; sandbox
// https://sandbox.carrybee.com).

export function buildCarrybeePayload(order, courier) {
  return {
    store_id: Number(courier.carrybeeStoreId) || courier.carrybeeStoreId,
    merchant_order_id: String(order.id),
    recipient_name: order.customerName,
    recipient_phone: order.phone,
    recipient_address: order.address,
    cod_amount: Number(order.total) || 0,
    item_quantity: Number(order.quantity) || 1,
    item_weight: 0.5,
    product_description: (Array.isArray(order.items) && order.items[0]?.name) || '',
    special_instruction: courier.note || '',
  };
}

export async function sendToCarrybee(order, courier) {
  const base = (process.env.CARRYBEE_BASE_URL || 'https://developers.carrybee.com')
    .replace(/\/+$/, '');
  const res = await fetch(`${base}/api/v1/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Client-ID': courier.carrybeeClientId,
      'Client-Secret': courier.carrybeeClientSecret,
      'Client-Context': courier.carrybeeClientContext,
    },
    body: JSON.stringify(buildCarrybeePayload(order, courier)),
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
  });
  const { json, text } = await readJson(res);
  const consignmentId =
    json?.data?.consignment_id ?? json?.consignment_id ??
    json?.order?.consignment_id ?? json?.data?.tracking_id ?? null;
  if (!res.ok || !consignmentId) {
    const msg = json?.message || json?.error?.message ||
      `CarryBee উত্তর দিয়েছে ${res.status}: ${text.slice(0, 200)}`;
    throw new Error(String(msg));
  }
  return { consignmentId: String(consignmentId) };
}

/* ---------------- Paperfly (api.paperfly.com.bd) ---------------- */
// Phase 41: documented in the merchant panel (Developer & Plugins
// → API Docs): Basic auth (panel username/password) + paperflykey
// header, POST /merchant/api/service/new_order_v2.php. UNVERIFIED
// against a real account yet. Base: PAPERFLY_BASE_URL.

export function buildPaperflyPayload(order, courier) {
  return {
    merchantOrderReference: String(order.id),
    storeName: courier.paperflyStoreName || '',
    productBrief: (Array.isArray(order.items) && order.items[0]?.name) || '',
    packagePrice: Number(order.total) || 0,
    maxWeight: 0.5,
    customerName: order.customerName,
    customerAddress: order.address,
    customerPhone: order.phone,
  };
}

export async function sendToPaperfly(order, courier) {
  const base = (process.env.PAPERFLY_BASE_URL || 'https://api.paperfly.com.bd')
    .replace(/\/+$/, '');
  const basic = Buffer.from(
    `${courier.paperflyUsername}:${courier.paperflyPassword}`).toString('base64');
  const res = await fetch(`${base}/merchant/api/service/new_order_v2.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${basic}`,
      paperflykey: courier.paperflyKey,
    },
    body: JSON.stringify(buildPaperflyPayload(order, courier)),
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
  });
  const { json, text } = await readJson(res);
  const consignmentId =
    json?.success?.tracking_number ?? json?.tracking_number ??
    json?.data?.tracking_number ?? json?.trackingNumber ?? null;
  if (!res.ok || !consignmentId) {
    const msg = json?.message || json?.error?.message ||
      `Paperfly উত্তর দিয়েছে ${res.status}: ${text.slice(0, 200)}`;
    throw new Error(String(msg));
  }
  return { consignmentId: String(consignmentId) };
}

/* ---------------- send + write-back ---------------- */

// Send one of the TENANT's orders to a provider and persist the
// outcome on the order. `courier` is the tenant's own credentials
// object. Returns { id, ok, consignmentId? , error? }.
export async function sendOrderToCourier(order, provider, courier) {
  const id = String(order.id);
  if (!['steadfast', 'pathao', 'redx', 'carrybee', 'paperfly'].includes(provider)) {
    return {
      id, ok: false,
      error: 'কোনো কুরিয়ার চালু করা নেই — কুরিয়ার ইন্টিগ্রেশনে গিয়ে একটি কুরিয়ার চালু করে সেভ করুন।',
    };
  }
  try {
    if (!courierConfigured(courier, provider)) {
      const label = { pathao: 'Pathao', redx: 'RedX', carrybee: 'CarryBee', paperfly: 'Paperfly' }[provider] || 'Steadfast';
      throw new Error(
        !courierProviderEnabled(courier, provider)
          ? `${label} চালু করা নেই — কুরিয়ার ইন্টিগ্রেশনে গিয়ে ${label} ট্যাব থেকে চালু করে সেভ করুন।`
          : provider === 'pathao'
            ? 'Pathao সেটআপ সম্পূর্ণ নয় — সেটিংস পেজে Client ID, Secret ও Store ID দিন।'
          : provider === 'redx'
            ? 'RedX সেটআপ সম্পূর্ণ নয় — সেটিংস পেজে API Token, Pickup Store ID ও ডেলিভারি এরিয়া দিন।'
          : provider === 'carrybee'
            ? 'CarryBee সেটআপ সম্পূর্ণ নয় — কুরিয়ার ট্যাবে Client ID, Secret, Context ও Store ID দিন।'
          : provider === 'paperfly'
            ? 'Paperfly সেটআপ সম্পূর্ণ নয় — কুরিয়ার ট্যাবে Username, Password ও Paperfly Key দিন।'
            : 'Steadfast সেটআপ সম্পূর্ণ নয় — সেটিংস পেজে API Key ও Secret Key দিন।'
      );
    }
    const { consignmentId } =
      provider === 'pathao'
        ? await sendToPathao(order, courier)
        : provider === 'redx'
          ? await sendToRedx(order, courier)
          : provider === 'carrybee'
            ? await sendToCarrybee(order, courier)
            : provider === 'paperfly'
              ? await sendToPaperfly(order, courier)
              : await sendToSteadfast(order, courier);
    await updateOrderForUser(id, order.userId, {
      courierProvider: provider,
      courierConsignmentId: consignmentId,
      courierStatus: 'sent',
      courierError: null,
    });
    // Phase 42: courier send counts the order (once, irreversible).
    await markOrderCounted(order.userId, id).catch(() => {});
    return { id, ok: true, consignmentId };
  } catch (err) {
    const message = err && err.message ? err.message : 'কুরিয়ারে পাঠানো যায়নি।';
    await updateOrderForUser(id, order.userId, {
      courierProvider: provider,
      courierStatus: 'failed',
      courierError: message.slice(0, 500),
    }).catch(() => {});
    return { id, ok: false, error: message };
  }
}

// Phase 23 research: auto-send to the default courier when the seller
// confirms an order (first arrival at processing), if the toggle is
// on. Never sends twice, never blocks the status change; failures
// land on the order's courierError like a manual send.
export async function maybeAutoSendCourier(user, order) {
  const courier = user?.courier || {};
  if (!courierAutoSendOnConfirm(courier)) return { skipped: 'auto-send-off' };
  if (order.courierStatus === 'sent') return { skipped: 'already-sent' };
  const provider = defaultCourierProvider(courier);
  if (!provider) return { skipped: 'no-enabled-courier' };
  return sendOrderToCourier(order, provider, courier);
}
