// Server-only: custom-domain DNS verification + Vercel project-domain
// attach. Never imported by client components (uses node:dns + fetch).
import dns from 'node:dns/promises';
import { pointsToVercel } from './custom-domain.js';

// Injectable resolver shape (tests stub this — no real DNS in tests):
//   { resolve4(host) -> string[], resolveCname(host) -> string[] }
// A lookup failure (ENOTFOUND etc.) is an empty answer, not a throw —
// "not pointing at Vercel (yet)" is a normal state for a pending domain.
async function answers(resolver, method, host) {
  try {
    return (await resolver[method](host)) || [];
  } catch {
    return [];
  }
}

export async function checkDomainDns(hostname, resolver = dns) {
  const host = String(hostname || '').toLowerCase();
  const labels = host.split('.');
  const [aRecords, cnameRecords] = await Promise.all([
    answers(resolver, 'resolve4', host),
    // Apex names can't hold a CNAME — only look for one on subdomains.
    labels.length > 2 ? answers(resolver, 'resolveCname', host) : Promise.resolve([]),
  ]);
  return { ok: pointsToVercel({ aRecords, cnameRecords }), aRecords, cnameRecords };
}

// Vercel project identifiers for the API attach. The token gates
// everything: without VERCEL_API_TOKEN the attach is skipped and the
// domain must be added once by hand in the Vercel dashboard (the
// /super panel lists pending custom domains for exactly that).
export function vercelConfig(env = process.env) {
  return {
    token: String(env.VERCEL_API_TOKEN || '').trim(),
    projectId: String(env.VERCEL_PROJECT_ID || '').trim(),
    teamId: String(env.VERCEL_TEAM_ID || '').trim(),
  };
}
export const vercelAttachConfigured = (env = process.env) => !!vercelConfig(env).token;

// POST the domain to the Vercel project's domains endpoint. Returns
// { skipped: true } when no token is configured, { ok: true } on
// success (including "already added"), or { ok: false, error }.
// Never throws — DNS status stays the source of truth for routing.
export async function attachDomainToVercel(hostname, env = process.env, fetchFn = fetch) {
  const { token, projectId, teamId } = vercelConfig(env);
  if (!token) return { skipped: true };
  if (!projectId) return { ok: false, error: 'VERCEL_PROJECT_ID সেট করা নেই।' };
  try {
    const qs = teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
    const res = await fetchFn(
      `https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/domains${qs}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: hostname }),
      },
    );
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => ({}));
    const code = data?.error?.code || '';
    // Re-attaching an already-added domain is a success for our flow.
    if (code === 'domain_already_in_use' || code === 'domain_already_exists') return { ok: true };
    return { ok: false, error: data?.error?.message || `Vercel API ${res.status}` };
  } catch (e) {
    return { ok: false, error: String(e?.message || e).slice(0, 200) };
  }
}
