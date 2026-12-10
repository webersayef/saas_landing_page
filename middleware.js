import { NextResponse } from 'next/server';
import { shopSlugFromHost, rootDomainFromEnv } from './lib/subdomain.js';

// Shop subdomains: https://<slug>.funnelbd.com/ serves the same public shop
// page as https://funnelbd.com/s/<slug> (internal rewrite — the browser URL
// stays on the subdomain). Root domain, www, reserved subdomains, localhost
// and foreign hosts (e.g. the *.vercel.app URL) are handled exactly as
// before. /s/[slug] itself is untouched (backwards compatible).
export function middleware(req) {
  const slug = shopSlugFromHost(req.headers.get('host'), rootDomainFromEnv());
  if (!slug) return NextResponse.next();

  const { pathname } = req.nextUrl;

  // The shop page itself.
  if (pathname === '/') {
    const url = req.nextUrl.clone();
    url.pathname = `/s/${slug}`;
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
  url.host = rootDomainFromEnv();
  url.port = '';
  return NextResponse.redirect(url, 307);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
