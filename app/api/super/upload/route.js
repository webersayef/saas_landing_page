// Phase 40 — Super Admin framed-photo upload for demo template
// cards. Same storage as tenant media (saas-media bucket / local
// uploads) under a fixed "super-admin" prefix; no media record —
// the URL is stored on the demo template entry itself.
import { NextResponse } from 'next/server';
import { getSuperSession } from '@/lib/auth-server';
import { hasPermission } from '@/lib/admins';
import { validateUpload, storeUpload } from '@/lib/media';
import { NO_STORE_HEADERS } from '@/lib/http';

const err = (msg, status = 400) => NextResponse.json(
  { ok: false, error: msg }, { status, headers: NO_STORE_HEADERS });

export async function POST(req) {
  const session = await getSuperSession();
  if (!session) return err('লগইন করুন।', 401);
  if (!hasPermission(session, 'settings')) return err('আপনার এই কাজ করার অনুমতি নেই।', 403);
  let form;
  try { form = await req.formData(); } catch { return err('ভুল ডেটা পাঠানো হয়েছে।'); }
  const file = form.get('file');
  if (!file || typeof file.arrayBuffer !== 'function') return err('কোনো ফাইল পাওয়া যায়নি।');
  const v = validateUpload({ contentType: file.type, size: file.size });
  if (!v.ok) return err(v.error);
  const buffer = Buffer.from(await file.arrayBuffer());
  const stored = await storeUpload('super-admin', buffer, file.type, v.ext);
  if (!stored.ok) return err(stored.error, stored.storageMissing ? 503 : 502);
  return NextResponse.json({ ok: true, url: stored.url }, { headers: NO_STORE_HEADERS });
}
