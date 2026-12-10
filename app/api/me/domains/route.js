// Custom-domain management for ONE of the tenant's own pages
// (Phase 7). Every handler resolves the session user first and loads
// the page through getPageByIdForUser — a page the caller does not own
// is a 404, so attach/verify/detach can never touch another tenant's
// domain. The attach flow: validate + platform-wide uniqueness → save
// as 'pending' → (Vercel API attach when a token is configured) → the
// owner sets the DNS records we show → যাচাই করুন runs the DNS check
// and flips the status to 'active', which is what middleware serves.
import { NextResponse } from 'next/server';
import { getTenantUser } from '@/lib/auth-server';
import { getPageByIdForUser, getPageByCustomDomain, updatePageForUser } from '@/lib/store';
import { normalizeHostname, dnsInstructionsFor } from '@/lib/custom-domain';
import { checkDomainDns, attachDomainToVercel, vercelAttachConfigured } from '@/lib/domain-check';

// Phase 13: no-store responses + throws surface as Bangla JSON
// errors, never unhandled HTML 500s (see app/api/me/[resource]).
const J = (data, init) => NextResponse.json(data, {
  ...init,
  headers: { 'Cache-Control': 'no-store', ...((init && init.headers) || {}) },
});
const err = (msg, status = 400) => J({ error: msg }, { status });
const guard = (fn) => async (...args) => {
  try {
    return await fn(...args);
  } catch {
    return err('সার্ভারে সমস্যা হয়েছে — কিছুক্ষণ পর আবার চেষ্টা করুন।', 500);
  }
};

async function ownPage(user, pageId) {
  if (!pageId) return null;
  return getPageByIdForUser(pageId, user.id);
}

function present(page) {
  const cd = page.customDomain || null;
  return {
    page,
    customDomain: cd,
    instructions: cd ? dnsInstructionsFor(cd.hostname) : null,
    // Without a Vercel API token the domain must be added once in the
    // Vercel dashboard (the /super list exists for that) — tell the
    // owner plainly instead of letting them wait for DNS alone.
    vercelAutoAttach: vercelAttachConfigured(),
  };
}

async function postHandler(req) {
  const user = await getTenantUser();
  if (!user) return err('লগইন করুন।', 401);
  const body = await req.json().catch(() => ({}));
  const page = await ownPage(user, body.pageId);
  if (!page) return err('পেজ পাওয়া যায়নি।', 404);

  const v = normalizeHostname(body.domain);
  if (!v.ok) return err(v.error);
  const hostname = v.hostname;

  // One domain → one page, platform-wide (any tenant, any status).
  const conflict = await getPageByCustomDomain(hostname);
  if (conflict && conflict.id !== page.id) {
    return err('এই ডোমেইনটি ইতিমধ্যে অন্য একটি পেজে যোগ করা আছে।', 409);
  }

  const customDomain = {
    hostname,
    status: 'pending',
    addedAt: new Date().toISOString(),
    lastCheckedAt: null,
  };
  const updated = await updatePageForUser(page.id, user.id, { customDomain });
  if (!updated) return err('পেজ পাওয়া যায়নি।', 404);

  // Best-effort: with a token configured, register the domain on the
  // Vercel project right away; without one it stays a manual step and
  // the /super pending list shows it. Failure never blocks the attach.
  const vercel = await attachDomainToVercel(hostname);
  return J({ ...present(updated), vercel });
}

async function patchHandler(req) {
  const user = await getTenantUser();
  if (!user) return err('লগইন করুন।', 401);
  const body = await req.json().catch(() => ({}));
  const page = await ownPage(user, body.pageId);
  if (!page) return err('পেজ পাওয়া যায়নি।', 404);
  const cd = page.customDomain;
  if (!cd?.hostname) return err('এই পেজে কোনো কাস্টম ডোমেইন যোগ করা নেই।');

  const check = await checkDomainDns(cd.hostname);
  const next = {
    ...cd,
    status: check.ok ? 'active' : 'pending',
    lastCheckedAt: new Date().toISOString(),
  };
  const updated = await updatePageForUser(page.id, user.id, { customDomain: next });
  if (!updated) return err('পেজ পাওয়া যায়নি।', 404);

  // Once DNS proves the domain points at Vercel, make sure it is also
  // registered on the project (no-op without a token).
  const vercel = check.ok ? await attachDomainToVercel(cd.hostname) : null;
  return J({
    ...present(updated),
    check,
    vercel,
    message: check.ok
      ? '✅ ডোমেইনটি সক্রিয় হয়েছে — এখন এই ডোমেইনেই আপনার পেজ চলবে।'
      : 'DNS এখনো Vercel-এর দিকে পয়েন্ট করছে না। রেকর্ডগুলো ঠিকমতো বসিয়ে কিছুক্ষণ অপেক্ষা করে আবার যাচাই করুন (DNS ছড়াতে কয়েক ঘণ্টা পর্যন্ত লাগতে পারে)।',
  });
}

async function deleteHandler(req) {
  const user = await getTenantUser();
  if (!user) return err('লগইন করুন।', 401);
  const body = await req.json().catch(() => ({}));
  const page = await ownPage(user, body.pageId);
  if (!page) return err('পেজ পাওয়া যায়নি।', 404);
  const updated = await updatePageForUser(page.id, user.id, { customDomain: null });
  if (!updated) return err('পেজ পাওয়া যায়নি।', 404);
  return J({ page: updated, customDomain: null });
}

export const POST = guard(postHandler);

export const PATCH = guard(patchHandler);

export const DELETE = guard(deleteHandler);
