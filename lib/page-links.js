// Phase 21 — customer-facing page links.
//
// Owner decision: the two links shown to customers are the free
// subdomain (hijab.funnelbd.com) and the custom domain. The /s/<slug>
// path keeps working silently as a backup — it is just no longer
// promoted in the dashboard. A Bangla slug makes an ugly punycode
// subdomain (xn--…), so page creation now pushes an English slug
// with a live preview + warning (see pages/new).
//
// Pure helpers, unit-testable. Root domain defaults to funnelbd.com
// and follows NEXT_PUBLIC_ROOT_DOMAIN when set (same source the
// middleware uses, lib/subdomain.js).
import { DEFAULT_ROOT_DOMAIN } from './subdomain.js';

export function rootDomain() {
  return process.env.NEXT_PUBLIC_ROOT_DOMAIN || DEFAULT_ROOT_DOMAIN;
}

// True when the slug can be a clean subdomain label as-is.
export function isAsciiSlug(slug) {
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(String(slug || ''));
}

export function subdomainHost(slug, root = rootDomain()) {
  return `${String(slug || '').trim()}.${root}`;
}

export function subdomainUrl(slug, root = rootDomain()) {
  return `https://${subdomainHost(slug, root)}`;
}

// The link a customer should get: active custom domain first, else
// the free subdomain. (/s/ remains a working backup, never shown.)
export function customerLink(page, root = rootDomain()) {
  const cd = page?.customDomain;
  if (cd?.status === 'active' && cd.hostname) return `https://${cd.hostname}`;
  return subdomainUrl(page?.slug, root);
}

// Slug the server will derive from title/slug input (display
// preview only — mirrors lib/templates slugify exactly, including
// keeping the Bengali block, so the preview never lies).
export function previewSlug(title, slug) {
  const raw = String(slug || '').trim() || String(title || '').trim();
  const cleaned = raw.toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || 'my-shop';
}

// English slug suggestion from a title: keep its Latin words/numbers
// ("Salat Hijab অফার" → "salat-hijab"). Returns '' when the title
// has no usable Latin part — the UI then asks for a manual English
// slug instead of inventing a transliteration.
export function suggestEnglishSlug(title) {
  const parts = String(title || '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return isAsciiSlug(parts) ? parts : '';
}
