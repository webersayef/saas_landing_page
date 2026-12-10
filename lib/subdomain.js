// Shop-subdomain routing helpers (pure, unit-testable — middleware.js is a
// thin wrapper around these). A shop lives at https://<slug>.funnelbd.com/
// which middleware rewrites internally to /s/<slug> on the root domain app.

export const DEFAULT_ROOT_DOMAIN = 'funnelbd.com';

// Subdomains that must NEVER be treated as shop slugs.
export const RESERVED_SUBDOMAINS = new Set([
  'www', 'app', 'api', 'admin', 'super', 'mail', 'support', 'help', 'blog',
  'dashboard', 'login', 'register', 'static', 'cdn', 'dev', 'staging', 'test',
]);

const SLUG_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/* ---- Phase 12: punycode (RFC 3492) decoding -----------------------
   A Bangla shop name in a browser address bar becomes an IDNA
   A-label ("xn--…") in the Host header. Middleware runtimes have no
   domainToUnicode, so the label is decoded here with a small pure
   implementation to recover the page's Bangla slug. Returns null on
   any malformed input — a bad label is simply not a shop host. */
const PUNY = { base: 36, tmin: 1, tmax: 26, skew: 38, damp: 700, initialBias: 72, initialN: 128 };

function punyDigit(cp) {
  if (cp >= 48 && cp <= 57) return cp - 22; // 0-9 → 26..35
  if (cp >= 65 && cp <= 90) return cp - 65; // A-Z → 0..25
  if (cp >= 97 && cp <= 122) return cp - 97; // a-z → 0..25
  return -1;
}

function punyAdapt(delta, numPoints, first) {
  delta = first ? Math.floor(delta / PUNY.damp) : Math.floor(delta / 2);
  delta += Math.floor(delta / numPoints);
  let k = 0;
  while (delta > ((PUNY.base - PUNY.tmin) * PUNY.tmax) / 2) {
    delta = Math.floor(delta / (PUNY.base - PUNY.tmin));
    k += PUNY.base;
  }
  return k + Math.floor(((PUNY.base - PUNY.tmin + 1) * delta) / (delta + PUNY.skew));
}

export function punycodeDecode(input) {
  const str = String(input || '');
  if (!str || str.length > 63) return null;
  const output = [];
  let idx = 0;
  const delim = str.lastIndexOf('-');
  if (delim >= 0) {
    for (let i = 0; i < delim; i++) {
      const cp = str.charCodeAt(i);
      if (cp >= 0x80) return null; // the basic part must be ASCII
      output.push(cp);
    }
    idx = delim + 1;
  }
  let n = PUNY.initialN;
  let i = 0;
  let bias = PUNY.initialBias;
  while (idx < str.length) {
    const oldi = i;
    let w = 1;
    for (let k = PUNY.base; ; k += PUNY.base) {
      if (idx >= str.length) return null;
      const digit = punyDigit(str.charCodeAt(idx++));
      if (digit < 0) return null;
      i += digit * w;
      if (i > 0x7fffffff) return null; // overflow guard
      const t = k <= bias ? PUNY.tmin : (k >= bias + PUNY.tmax ? PUNY.tmax : k - bias);
      if (digit < t) break;
      w *= PUNY.base - t;
    }
    const numPoints = output.length + 1;
    bias = punyAdapt(i - oldi, numPoints, oldi === 0);
    n += Math.floor(i / numPoints);
    if (n > 0x10ffff) return null;
    i %= numPoints;
    output.splice(i, 0, n);
    i++;
  }
  try {
    return String.fromCodePoint(...output);
  } catch {
    return null;
  }
}

export function rootDomainFromEnv(env = process.env) {
  const v = String(env.NEXT_PUBLIC_ROOT_DOMAIN || '').trim().toLowerCase();
  return v || DEFAULT_ROOT_DOMAIN;
}

// Strip port + lowercase a Host header value.
export function hostnameOf(host) {
  return String(host || '').trim().toLowerCase().split(':')[0];
}

export function isLocalHost(host) {
  const h = hostnameOf(host);
  return h === 'localhost' || h.endsWith('.localhost') || h === '127.0.0.1' || h === '::1';
}

// Returns the shop slug for a Host header, or null when the host is not a
// shop subdomain (root domain, www, a reserved name, localhost, a foreign
// host such as the *.vercel.app URL, or anything malformed).
export function shopSlugFromHost(host, rootDomain = DEFAULT_ROOT_DOMAIN) {
  const h = hostnameOf(host);
  const root = String(rootDomain || DEFAULT_ROOT_DOMAIN).toLowerCase();
  if (!h || isLocalHost(h)) return null;
  if (h === root || h === `www.${root}`) return null;
  const suffix = `.${root}`;
  if (!h.endsWith(suffix)) return null;
  const sub = h.slice(0, -suffix.length);
  if (!sub || sub.includes('.')) return null; // multi-level — not a shop
  if (RESERVED_SUBDOMAINS.has(sub)) return null;
  // Phase 12: an IDNA A-label ("xn--…") is how a Bangla shop name
  // arrives in the Host header — decode it back to the page's slug
  // so Bangla-named shops resolve on their subdomain too.
  if (sub.startsWith('xn--')) {
    const decoded = punycodeDecode(sub.slice(4));
    if (!decoded) return null;
    const slug = decoded.trim().toLowerCase();
    if (!slug || slug.includes('.') || RESERVED_SUBDOMAINS.has(slug)) return null;
    return slug;
  }
  if (!SLUG_RE.test(sub)) return null;
  return sub;
}
