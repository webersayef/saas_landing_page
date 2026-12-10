// Image upload for the tenant media library (Phase 9) — ported
// from the demo's /api/admin/upload, multi-tenant: the session
// tenant owns the file, bytes land under their "<userId>/"
// storage prefix, and the upload is registered as a media record
// so the library + picker can list it. One file per request
// (multipart field "file"); multi-uploads are a client-side loop,
// exactly like the demo.
import { NextResponse } from 'next/server';
import { getTenantUser } from '@/lib/auth-server';
import { createMedia } from '@/lib/store';
import { validateUpload, storeUpload } from '@/lib/media';

const err = (msg, status = 400) => NextResponse.json({ ok: false, error: msg }, { status });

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
  const media = await createMedia({
    userId: user.id, name, url: stored.url, path: stored.path,
    size: Number(file.size) || 0, contentType: file.type,
  });
  return NextResponse.json({ ok: true, url: stored.url, media });
}
