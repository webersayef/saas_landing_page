// The tenant's media library (Phase 9): list own uploads, delete
// one (record + stored bytes, best-effort). Tenant-scoped through
// the store — another tenant's media is a 404, never listed.
import { NextResponse } from 'next/server';
import { getTenantUser } from '@/lib/auth-server';
import { listMediaByUser, getMediaByIdForUser, deleteMediaForUser } from '@/lib/store';
import { deleteStoredFile } from '@/lib/media';

const err = (msg, status = 400) => NextResponse.json({ ok: false, error: msg }, { status });

export async function GET() {
  const user = await getTenantUser();
  if (!user) return err('লগইন করুন।', 401);
  return NextResponse.json({ ok: true, media: await listMediaByUser(user.id) });
}

export async function DELETE(req) {
  const user = await getTenantUser();
  if (!user) return err('লগইন করুন।', 401);
  const { id } = await req.json().catch(() => ({}));
  const media = id ? await getMediaByIdForUser(id, user.id) : null;
  if (!media) return err('ছবি পাওয়া যায়নি।', 404);
  await deleteMediaForUser(id, user.id);
  await deleteStoredFile(media.path);
  return NextResponse.json({ ok: true });
}
