// Media storage (Phase 9) — SERVER ONLY. The bytes live in one of
// two places, behind the same media-record shape (lib/store.js):
//
//   • Supabase mode: the project's Supabase Storage, bucket
//     "saas-media" (created by supabase-saas-setup.sql), object path
//     "<userId>/<file>" — the tenant prefix means one tenant's
//     files are never mixed with another's. Public URL from the
//     Storage public endpoint.
//   • JSON/local mode: files under <store dir>/uploads/<userId>/,
//     served by app/api/media/file/[userId]/[name] (Next's public/
//     dir is read-only on serverless, so local mode keeps uploads
//     next to the JSON store instead).
//
// GRACEFUL DEGRADATION: when Supabase mode is on but the bucket
// does not exist yet (setup SQL not re-run), the Storage API
// errors — storeUpload returns { ok:false, storageMissing:true }
// and the upload route answers with a clear Bangla message. No
// media record is created for bytes that never landed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { supabaseEnabled, storePath } from './store.js';

export const MEDIA_BUCKET = 'saas-media';
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const UPLOAD_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

// Pure upload validation (type + size) — used by the upload route
// and the tests. Returns { ok, ext } or { ok:false, error }.
export function validateUpload({ contentType, size } = {}) {
  const ext = UPLOAD_TYPES[String(contentType || '').toLowerCase()];
  if (!ext) {
    return { ok: false, error: 'শুধু JPG, PNG, WebP বা GIF ছবি আপলোড করা যাবে।' };
  }
  const n = Number(size);
  if (!Number.isFinite(n) || n <= 0) {
    return { ok: false, error: 'ফাইলটি খালি বা পড়া যায়নি।' };
  }
  if (n > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'ছবিটি বড় — সর্বোচ্চ ৫ MB-এর ছবি আপলোড করা যাবে।' };
  }
  return { ok: true, ext };
}

// A storage file name that is safe in URLs and on disk, unique per
// upload: <timestamp36>-<random>.<ext>
export function uploadFileName(ext) {
  return `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
}

// Local-mode uploads root: SAAS_UPLOADS_DIR (tests) or "uploads"
// next to the JSON store file.
export function localUploadsDir() {
  if (process.env.SAAS_UPLOADS_DIR) return path.resolve(process.env.SAAS_UPLOADS_DIR);
  return path.join(path.dirname(storePath()), 'uploads');
}

const sbBase = () => String(process.env.SUPABASE_URL).replace(/\/+$/, '');
const sbHeaders = (extra = {}) => ({
  apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
  ...extra,
});

// Store one validated upload. Returns { ok, url, path } — path is
// the storage-relative "<userId>/<file>" used for later deletion —
// or { ok:false, error, storageMissing? }. Never throws.
export async function storeUpload(userId, buffer, contentType, ext) {
  const name = uploadFileName(ext);
  const relPath = `${userId}/${name}`;
  if (supabaseEnabled()) {
    try {
      const res = await fetch(`${sbBase()}/storage/v1/object/${MEDIA_BUCKET}/${relPath}`, {
        method: 'POST',
        headers: sbHeaders({ 'Content-Type': contentType, 'x-upsert': 'false' }),
        body: buffer,
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        // A missing bucket surfaces as 404 / "Bucket not found".
        const missing = res.status === 404 || /bucket not found/i.test(text);
        return {
          ok: false, storageMissing: missing,
          error: missing
            ? 'মিডিয়া স্টোরেজ এখনো চালু হয়নি — সাপোর্টে যোগাযোগ করুন।'
            : `আপলোড করা যায়নি (${res.status})। আবার চেষ্টা করুন।`,
        };
      }
      return { ok: true, path: relPath, url: `${sbBase()}/storage/v1/object/public/${MEDIA_BUCKET}/${relPath}` };
    } catch {
      return { ok: false, error: 'আপলোড করা যায়নি। আবার চেষ্টা করুন।' };
    }
  }
  try {
    const dir = path.join(localUploadsDir(), userId);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name), buffer);
    return { ok: true, path: relPath, url: `/api/media/file/${userId}/${name}` };
  } catch {
    return { ok: false, error: 'আপলোড করা যায়নি। আবার চেষ্টা করুন।' };
  }
}

// Best-effort byte deletion (record deletion never waits on it).
export async function deleteStoredFile(relPath) {
  if (!relPath) return;
  if (supabaseEnabled()) {
    try {
      await fetch(`${sbBase()}/storage/v1/object/${MEDIA_BUCKET}/${relPath}`, {
        method: 'DELETE', headers: sbHeaders(),
      });
    } catch { /* best-effort */ }
    return;
  }
  try {
    fs.unlinkSync(path.join(localUploadsDir(), relPath));
  } catch { /* already gone */ }
}

// Local-mode file read for the serving route. userId/name are
// validated against the exact shapes storeUpload produces, so no
// path traversal is possible.
const SAFE_ID = /^[A-Za-z0-9-]{8,64}$/;
const SAFE_NAME = /^[A-Za-z0-9-]+\.(jpg|png|webp|gif)$/;
export function readLocalUpload(userId, name) {
  if (!SAFE_ID.test(String(userId || '')) || !SAFE_NAME.test(String(name || ''))) {
    return null;
  }
  try {
    const file = path.join(localUploadsDir(), userId, name);
    if (!fs.existsSync(file)) return null;
    const ext = name.split('.').pop();
    const contentType = Object.keys(UPLOAD_TYPES).find((k) => UPLOAD_TYPES[k] === ext) || 'application/octet-stream';
    return { buffer: fs.readFileSync(file), contentType };
  } catch {
    return null;
  }
}
