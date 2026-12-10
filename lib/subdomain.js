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
  if (!SLUG_RE.test(sub)) return null;
  return sub;
}
