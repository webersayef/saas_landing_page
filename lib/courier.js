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

const FETCH_TIMEOUT = 15000;

// User-record `courier` keys that are credentials: the settings API
// masks these in responses and treats an empty submitted value as
// "keep the existing one" (see lib/auth-server.js + /api/me/settings).
export const COURIER_CREDENTIAL_KEYS = [
  'steadfastApiKey', 'steadfastSecret', 'pathaoClientId', 'pathaoSecret',
];

export function courierConfigured(courier, provider) {
  if (!courier) return false;
  if (provider === 'steadfast') {
    return Boolean(courier.steadfastApiKey && courier.steadfastSecret);
  }
  if (provider === 'pathao') {
    return Boolean(courier.pathaoClientId && courier.pathaoSecret && courier.pathaoStoreId);
  }
  return false;
}

// Which provider the UI should preselect: Steadfast when its keys
// are set, otherwise Pathao when configured, otherwise Steadfast.
export function defaultCourierProvider(courier) {
  if (courierConfigured(courier, 'steadfast')) return 'steadfast';
  if (courierConfigured(courier, 'pathao')) return 'pathao';
  return 'steadfast';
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

/* ---------------- send + write-back ---------------- */

// Send one of the TENANT's orders to a provider and persist the
// outcome on the order. `courier` is the tenant's own credentials
// object. Returns { id, ok, consignmentId? , error? }.
export async function sendOrderToCourier(order, provider, courier) {
  const id = String(order.id);
  try {
    if (!courierConfigured(courier, provider)) {
      throw new Error(
        provider === 'pathao'
          ? 'Pathao সেটআপ সম্পূর্ণ নয় — সেটিংস পেজে Client ID, Secret ও Store ID দিন।'
          : 'Steadfast সেটআপ সম্পূর্ণ নয় — সেটিংস পেজে API Key ও Secret Key দিন।'
      );
    }
    const { consignmentId } =
      provider === 'pathao'
        ? await sendToPathao(order, courier)
        : await sendToSteadfast(order, courier);
    await updateOrderForUser(id, order.userId, {
      courierProvider: provider,
      courierConsignmentId: consignmentId,
      courierStatus: 'sent',
      courierError: null,
    });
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
