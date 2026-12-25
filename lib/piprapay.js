// Phase 45 — PipraPay (self-hosted, pay.funnelbd.com) integration.
// Env-gated: PIPRAPAY_ENABLED=true + PIPRAPAY_BASE_URL +
// PIPRAPAY_API_KEY. Without env the manual TrxID flow is untouched.
// API: POST {base}/api/checkout/redirect, POST {base}/api/verify-payment
// Header: MHS-PIPRAPAY-API-KEY. Webhook is never trusted alone —
// every webhook/return re-verifies server-side before crediting.
export function piprapayConfig(env = process.env) {
  const base = String(env.PIPRAPAY_BASE_URL || '').replace(/\/+$/, '');
  const key = String(env.PIPRAPAY_API_KEY || '');
  return {
    enabled: env.PIPRAPAY_ENABLED === 'true' && !!base && !!key,
    base, key,
  };
}

// PipraPay whitelist checks the exact host, and its panel strips
// "www." when a domain is added — so only the apex (funnelbd.com)
// can ever be whitelisted, never www.funnelbd.com. The dashboard
// runs on www (canonical), so return/webhook URLs must be forced
// to the apex origin. Vercel 308-redirects apex -> www preserving
// path+query (and method/body), so the return route still runs
// with pp_id intact and lands the customer on www wallet.
export function piprapayOrigin(origin) {
  try {
    const u = new URL(String(origin || ''));
    if (u.hostname.startsWith('www.')) u.hostname = u.hostname.slice(4);
    return u.origin;
  } catch {
    return 'https://funnelbd.com';
  }
}

export function buildCreateBody({ user, amount, metadata, origin }) {
  const base = piprapayOrigin(origin);
  return {
    full_name: user.name || user.shopName || 'FunnelBD User',
    email_address: user.email,
    // PipraPay rejects empty mobile; older accounts may have no
    // WhatsApp saved — fall back so checkout still opens.
    mobile_number: user.whatsapp || user.phone || '01741783703',
    amount: String(amount),
    currency: 'BDT',
    metadata: JSON.stringify(metadata), // PipraPay wants a JSON string
    return_url: `${base}/api/payments/piprapay/return`,
    webhook_url: `${base}/api/payments/piprapay/webhook`,
  };
}

async function call(cfg, path, body, fetchImpl = fetch) {
  const res = await fetchImpl(`${cfg.base}/api${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'MHS-PIPRAPAY-API-KEY': cfg.key,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  // PipraPay v3 errors are nested: {error:{code,message}} — surface
  // the real reason (e.g. domain not whitelisted) instead of hiding it.
  if (!res.ok) throw new Error(
    data.error?.message || data.message || `PipraPay ${res.status}`);
  return data;
}

export async function createPipraPayCheckout(cfg, args, fetchImpl) {
  const data = await call(cfg, '/checkout/redirect',
    buildCreateBody(args), fetchImpl);
  const ppId = data.pp_id || data.data?.pp_id;
  const ppUrl = data.pp_url || data.data?.pp_url;
  if (!ppId || !ppUrl) throw new Error('PipraPay checkout তৈরি হয়নি।');
  return { ppId: String(ppId), ppUrl: String(ppUrl) };
}

export async function verifyPipraPay(cfg, ppId, fetchImpl) {
  const data = await call(cfg, '/verify-payment',
    { pp_id: String(ppId) }, fetchImpl);
  const d = data.data || data;
  let metadata = d.metadata || {};
  if (typeof metadata === 'string') {
    try { metadata = JSON.parse(metadata); } catch { metadata = {}; }
  }
  return {
    status: String(d.status || '').toLowerCase(),
    amount: Number(d.amount) || 0,
    method: d.gateway || d.payment_method || '',
    trxId: d.transaction_id || '',
    metadata,
  };
}

// Pure decision: credit only on completed + exact amount match.
export function paymentDecision(record, verified) {
  if (!record || record.status !== 'pending') return 'already';
  if (verified.status !== 'completed') return 'pending';
  const expected = Number(record.price ?? record.amount) || 0;
  if (Math.abs(verified.amount - expected) > 0.01) return 'amount-mismatch';
  return 'credit';
}
