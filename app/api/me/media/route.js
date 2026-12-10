// The tenant's media library (Phase 9): list own uploads, delete
// one (record + stored bytes, best-effort). Tenant-scoped through
// the store — another tenant's media is a 404, never listed.
//
// Phase 13: responses are no-store (the post-delete refetch used
// to come back from the browser's HTTP cache, so a deleted photo
// stayed on screen until a manual reload), and store failures
// surface as Bangla JSON errors instead of unhandled HTML 500s
// that left the UI silently stale.
import { NextResponse } from 'next/server';
import { getTenantUser } from '@/lib/auth-server';
import { listMediaByUser, getMediaByIdForUser, deleteMediaForUser } from '@/lib/store';
import { deleteStoredFile } from '@/lib/media';
import { NO_STORE_HEADERS } from '@/lib/http';

const J = (data, init) => NextResponse.json(data, {
  ...init,
  headers: { ...NO_STORE_HEADERS, ...((init && init.headers) || {}) },
});
const err = (msg, status = 400) => J({ ok: false, error: msg }, { status });
const guard = (fn) => async (...args) => {
  try {
    return await fn(...args);
  } catch {
    return err('সার্ভারে সমস্যা হয়েছে — কিছুক্ষণ পর আবার চেষ্টা করুন।', 500);
  }
};

async function getHandler() {
  const user = await getTenantUser();
  if (!user) return err('লগইন করুন।', 401);
  return J({ ok: true, media: await listMediaByUser(user.id) });
}

async function deleteHandler(req) {
  const user = await getTenantUser();
  if (!user) return err('লগইন করুন।', 401);
  const { id } = await req.json().catch(() => ({}));
  const media = id ? await getMediaByIdForUser(id, user.id) : null;
  if (!media) return err('ছবি পাওয়া যায়নি।', 404);
  await deleteMediaForUser(id, user.id);
  await deleteStoredFile(media.path);
  return J({ ok: true });
}

export const GET = guard(getHandler);
export const DELETE = guard(deleteHandler);
