// Internal host→page lookup for middleware (Phase 7). Middleware runs
// on the edge and cannot read the store directly in this codebase, so
// it asks this route: GET /api/domains/lookup?host=<hostname> →
// { slug } for an ACTIVE custom domain, 404 otherwise. Only the slug
// is exposed — no tenant data. Responses carry a short shared cache
// header and middleware adds its own per-instance cache on top, so a
// busy shop domain does not turn into a store read per request.
import { NextResponse } from 'next/server';
import { getPageByCustomDomain } from '@/lib/store';
import { hostnameOf } from '@/lib/subdomain';

export async function GET(req) {
  const host = hostnameOf(new URL(req.url).searchParams.get('host'));
  if (!host) return NextResponse.json({ error: 'host required' }, { status: 400 });
  const page = await getPageByCustomDomain(host);
  if (!page || page.customDomain?.status !== 'active') {
    return NextResponse.json(
      { error: 'not found' },
      { status: 404, headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' } },
    );
  }
  return NextResponse.json(
    { slug: page.slug },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
  );
}
