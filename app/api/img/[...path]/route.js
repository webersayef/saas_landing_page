// Serves the Phase 25 packed images (lib/images-data.js):
//   /api/img/template-thumbs/<id>.jpg   template picker + homepage
//   /api/img/section-thumbs/<id>.jpg    section library previews
//   /api/img/template-assets/<file>     template product photos
// They live in code (base64) because binary files cannot go
// through the code push; immutable cache headers mean browsers
// download each image once. Works on shop subdomains too —
// middleware passes /api/* through on every host.
import images from '@/lib/images-data';
import logos from '@/lib/logo-data';

export async function GET(req, { params }) {
  const { path: parts } = await params;
  const key = (parts || []).join('/');
  const b64 = images[key] || logos[key];
  if (!b64) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(b64, 'base64'), {
    headers: {
      'Content-Type': key.endsWith('.png') ? 'image/png' : 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
