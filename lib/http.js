// Shared HTTP helpers for API routes (Phase 13).
//
// ROOT CAUSE of the "deleted item stays on screen until reload" bug:
// the tenant API's GET responses carried NO Cache-Control header at
// all, so browsers served the follow-up list fetch (the load() right
// after a DELETE) from their HTTP cache — the pre-delete list — and
// only a manual reload (which bypasses the cache) showed the truth.
// Every per-user API response is now explicitly no-store, and the
// dashboard's fetch helpers also pass cache:'no-store' (defence in
// depth: header for every client, fetch option for every call site).

export const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

// Set the no-store header on a Response (NextResponse included) and
// return it. Never throws — an immutable-headers response is
// returned untouched rather than breaking the request.
export function noStore(res) {
  try {
    res.headers.set('Cache-Control', 'no-store');
  } catch { /* immutable headers — leave the response as-is */ }
  return res;
}
