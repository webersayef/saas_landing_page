// Shared, pure integration-state helpers (Phase 23).
//
// Marketing enable flags live in modules.marketing; courier enable
// flags live in user.courier.enabledProviders. Both are existing JSON
// columns, so Phase 23 needs no SQL. This module is safe to import
// from client components (no secrets, no store access): the dashboard
// receives masked courier credentials plus courierSet flags, while the
// server passes the raw courier object and omits courierSet.

export const COURIER_PROVIDERS = [
  { id: 'steadfast', label: 'Steadfast' },
  { id: 'pathao', label: 'Pathao' },
  { id: 'redx', label: 'RedX' },
  // Phase 41: CarryBee + Paperfly. Both have merchant APIs gated
  // behind account credentials (no public docs for CarryBee;
  // Paperfly docs live in its merchant panel) — tabs + send paths
  // are ready, real-account verification still pending.
  { id: 'carrybee', label: 'CarryBee' },
  { id: 'paperfly', label: 'Paperfly' },
];

export const COURIER_PROVIDER_IDS = COURIER_PROVIDERS.map((p) => p.id);

// Are all credentials/defaults needed to send present? On the client
// the secret values themselves are masked, so courierSet answers for
// those keys; non-secret defaults are read from courier directly.
export function courierCredentialsReady(courier, provider, courierSet = null) {
  if (!courier || typeof courier !== 'object') return false;
  const has = (key) => (courierSet ? Boolean(courierSet[key]) : Boolean(courier[key]));
  if (provider === 'steadfast') {
    return has('steadfastApiKey') && has('steadfastSecret');
  }
  if (provider === 'pathao') {
    return has('pathaoClientId') && has('pathaoSecret') && Boolean(courier.pathaoStoreId);
  }
  if (provider === 'redx') {
    return has('redxToken')
      && Boolean(courier.redxPickupStoreId)
      && Boolean(courier.redxDefaultAreaId);
  }
  if (provider === 'carrybee') {
    return has('carrybeeClientId') && has('carrybeeClientSecret')
      && has('carrybeeClientContext') && Boolean(courier.carrybeeStoreId);
  }
  if (provider === 'paperfly') {
    return Boolean(courier.paperflyUsername)
      && has('paperflyPassword') && has('paperflyKey');
  }
  return false;
}

// Explicit enable flag wins. Records saved before Phase 23 have no
// flag: a fully configured courier was effectively enabled, so infer
// ON for it (existing tenants keep working); an unconfigured one is
// OFF until the seller enables it in its tab.
export function courierProviderEnabled(courier, provider, courierSet = null) {
  const flags = courier && typeof courier === 'object' ? courier.enabledProviders : null;
  if (flags && typeof flags === 'object' && typeof flags[provider] === 'boolean') {
    return flags[provider];
  }
  return courierCredentialsReady(courier, provider, courierSet);
}

// Providers that may appear in order send options: enabled AND ready.
export function enabledCourierProviders(courier, courierSet = null) {
  return COURIER_PROVIDERS.filter((p) => (
    courierProviderEnabled(courier, p.id, courierSet)
    && courierCredentialsReady(courier, p.id, courierSet)
  ));
}

export function cleanCourierEnabledProviders(input, existing) {
  const next = {};
  const cur = existing && typeof existing === 'object' ? existing : {};
  for (const id of COURIER_PROVIDER_IDS) {
    if (typeof cur[id] === 'boolean') next[id] = cur[id];
  }
  if (input && typeof input === 'object') {
    for (const id of COURIER_PROVIDER_IDS) {
      if (id in input) next[id] = Boolean(input[id]);
    }
  }
  return next;
}

// Phase 23 research: the seller's chosen default courier wins when it
// is enabled + ready; otherwise the first enabled + ready provider.
export function defaultCourierProviderFrom(courier, courierSet = null) {
  const enabled = enabledCourierProviders(courier, courierSet);
  const chosen = courier && typeof courier === 'object' ? courier.defaultProvider : '';
  return (enabled.find((p) => p.id === chosen) || enabled[0])?.id || '';
}

export function courierAutoSendOnConfirm(courier) {
  return Boolean(courier && typeof courier === 'object'
    && courier.autoSendOnConfirm === true);
}

// Public tracking link for a sent parcel. Steadfast/Pathao have
// public tracking pages; RedX has no documented public tracking
// page, so the UI offers copying the consignment ID instead.
export function courierTrackingUrl(provider, consignmentId, phone) {
  const id = String(consignmentId || '').trim();
  if (!id) return '';
  if (provider === 'steadfast') {
    return `https://steadfast.com.bd/track/consignment/${encodeURIComponent(id)}`;
  }
  if (provider === 'pathao') {
    const q = new URLSearchParams({ consignment_id: id });
    if (phone) q.set('phone', String(phone));
    return `https://merchant.pathao.com/tracking?${q.toString()}`;
  }
  return '';
}
