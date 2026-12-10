// Image upload for the tenant media library (Phase 9) — ported
// from the demo's /api/admin/upload, multi-tenant: the session
// tenant owns the file, bytes land under their "<userId>/"
// storage prefix, and the upload is registered as a media record
// so the library + picker can list it. One file per request
// (multipart field "file"); multi-uploads are a client-side loop,
// exactly like the demo.
//
// Phase 13: the record insert is guarded — when the DB write fails
// (e.g. the live saas_media table is missing because the Phase 9
// SQL was never run there), the already-stored bytes are removed
// again (no orphans in the bucket) and the client gets a clear
// Bangla JSON error instead of an unhandled HTML 500.
import { NextResponse } from 'next/server';
import { getTenantUser } from '@/lib/auth-server';
import { createMedia } from '@/lib/store';
import { validateUpload, storeUpload, deleteStoredFile } from '@/lib/media';
import { NO_STORE_HEADERS } from '@/lib/http';

const err = (msg, status = 400) => NextResponse.json(
  { ok: false, error: msg }, { status, headers: NO_STORE_HEADERS });

export async function POST(req) {
  const user = await getTenantUser();
  if (!user) return err('লগইন করুন।', 401);

  let form;
  try {
    form = await req.formData();
  } catch {
    return err('ভুল ডেটা পাঠানো হয়েছে।');
  }
  const file = form.get('file');
  if (!file || typeof file.arrayBuffer !== 'function') {
    return err('কোনো ফাইল পাওয়া যায়নি।');
  }
  const v = validateUpload({ contentType: file.type, size: file.size });
  if (!v.ok) return err(v.error);

  const buffer = Buffer.from(await file.arrayBuffer());
  const stored = await storeUpload(user.id, buffer, file.type, v.ext);
  if (!stored.ok) return err(stored.error, stored.storageMissing ? 503 : 502);

  const name = String(file.name || 'image').slice(0, 200);
  let media;
  try {
    media = await createMedia({
      userId: user.id, name, url: stored.url, path: stored.path,
      size: Number(file.size) || 0, contentType: file.type,
    });
  } catch {
    // Bytes landed but the record did not — remove the orphan so
    // the bucket never fills with files nobody can see or delete.
    await deleteStoredFile(stored.path);
    return err('ছবির তথ্য সেভ করা যায়নি — ডাটাবেসে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।', 500);
  }
  return NextResponse.json(
    { ok: true, url: stored.url, media }, { headers: NO_STORE_HEADERS });
}
