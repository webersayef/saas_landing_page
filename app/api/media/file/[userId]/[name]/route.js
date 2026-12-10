// Local-mode upload serving (Phase 9): in JSON/local mode uploads
// live next to the JSON store (not in public/, which is read-only
// on serverless), so they are served through this route. The
// userId/name shapes are strictly validated in lib/media.js — no
// path traversal. In Supabase mode uploads have direct public
// Storage URLs and this route simply 404s.
import { readLocalUpload } from '@/lib/media';

export async function GET(req, { params }) {
  const { userId, name } = await params;
  const found = readLocalUpload(userId, name);
  if (!found) return new Response('Not found', { status: 404 });
  return new Response(found.buffer, {
    headers: {
      'Content-Type': found.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
