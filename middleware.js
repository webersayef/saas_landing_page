import { NextResponse } from 'next/server';
import { shopSlugFromHost, rootDomainFromEnv, hostnameOf } from './lib/subdomain.js';
import { isCustomDomainCandidate } from './lib/custom-domain.js';

// Shop hosts serve the tenant's public shop page at the host root:
//   • https://<slug>.funnelbd.com/   (Phase 3 subdomain — pure host parse)
//   • https://yourshop.com/          (Phase 7 custom domain — the page
//     record's verified customDomain, resolved via the internal
//     /api/domains/lookup route because middleware cannot read the
//     store directly in this codebase's edge setup)
// Both rewrite internally to /s/<slug> — the browser URL stays on the
// shop's own host. Root domain, www, reserved subdomains, localhost
// and foreign hosts (e.g. the *.vercel.app URL) are handled exactly as
// before. /s/[slug] itself is untouched (backwards compatible).

// Per-instance lookup cache: a warm middleware instance re-asks the
// lookup route at most once a minute per host (30s for unknown hosts),
// so busy shop domains don't become a store read per request.
// Tradeoff: a freshly activated (or just removed) domain can take up
// to ~60s to start/stop routing on a given instance.
const lookupCache = new Map();
const POSITIVE_TTL = 60000;
const NEGATIVE_TTL = 30000;

// The lookup is fetched from the app's OWN base URL (APP_URL, else
// the deployment's VERCEL_URL, else the request origin) — never from
// the custom host itself, so resolution works even before the
// domain's DNS has fully propagated to this instance.
function lookupBase(req) {
  const app = String(process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (app) return app;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return req.nextUrl.origin;
}

async function customDomainSlug(req, host) {
  const hit = lookupCache.get(host);
  if (hit && hit.expires > Date.now()) return hit.slug;
  let slug = null;
  try {
    const res = await fetch(
      `${lookupBase(req)}/api/domains/lookup?host=${encodeURIComponent(host)}`,
    );
    if (res.ok) slug = (await res.json())?.slug || null;
  } catch {
    slug = null; // lookup trouble must never break the site — fall through
  }
  if (lookupCache.size > 500) lookupCache.clear();
  lookupCache.set(host, {
    slug,
    expires: Date.now() + (slug ? POSITIVE_TTL : NEGATIVE_TTL),
  });
  return slug;
}

export async function middleware(req) {
  const root = rootDomainFromEnv();
  const host = req.headers.get('host');
  let slug = shopSlugFromHost(host, root);
  if (!slug && isCustomDomainCandidate(host, root)) {
    slug = await customDomainSlug(req, hostnameOf(host));
  }
  if (!slug) return NextResponse.next();

  const { pathname } = req.nextUrl;

  // The shop page itself.
  if (pathname === '/') {
    const url = req.nextUrl.clone();
    url.pathname = `/s/${slug}`;
    return NextResponse.rewrite(url);
  }

  // Phase 10: the post-order thank-you page lives on the shop host
  // too (the order form navigates here so the sessionStorage
  // summary stays on the same origin).
  if (pathname === '/thank-you') {
    const url = req.nextUrl.clone();
    url.pathname = `/s/${slug}/thank-you`;
    return NextResponse.rewrite(url);
  }

  // Infrastructure paths stay on this host: /api/* (the shop page's order
  // form posts to /api/public/order) and any file-like asset (JS/CSS chunks
  // under /_next, manifest, service worker, icons, favicon).
  if (pathname.startsWith('/api/') || pathname.startsWith('/_next/') || /\.[a-z0-9]+$/i.test(pathname)) {
    return NextResponse.next();
  }

  // Everything else (e.g. /login, /dashboard) lives on the root domain only.
  const url = req.nextUrl.clone();
  url.host = root;
  url.port = '';
  return NextResponse.redirect(url, 307);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
