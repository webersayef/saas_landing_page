// Phase 21 — per-tenant site identity (WordPress-style site title +
// favicon), set from the main Settings screen and applied to every
// storefront page of the tenant (<title> + favicon link).
//
// Storage: user.modules.site = { title, faviconUrl } inside the
// existing saas_users.modules jsonb — NO new column, NO SQL.
// Everything here is pure and unit-testable; the settings PATCH
// route whitelists through cleanSiteSettings so arbitrary client
// input can never reach the storefront head.

export const SITE_TITLE_MAX = 120;
export const FAVICON_URL_MAX = 500;

// A favicon may be an uploaded media file (relative /api/media/…
// path in local mode, absolute Supabase Storage URL in production)
// or any https image the owner pastes. javascript:/data: and other
// schemes are never allowed into a <link rel="icon">.
export function isSafeFaviconUrl(url) {
  const u = String(url || '').trim();
  if (!u || u.length > FAVICON_URL_MAX) return false;
  if (u.startsWith('/api/media/')) return !u.includes('..');
  try {
    const parsed = new URL(u);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// Effective site identity for a user record (older users have none).
export function getSiteSettings(user) {
  const site = user?.modules?.site;
  const title = typeof site?.title === 'string' ? site.title.trim().slice(0, SITE_TITLE_MAX) : '';
  const faviconUrl = isSafeFaviconUrl(site?.faviconUrl) ? String(site.faviconUrl).trim() : '';
  return { title, faviconUrl };
}

// Sanitise a submitted partial update against the previous value:
// only keys actually present change; unsafe favicon values are
// dropped back to the previous one (empty string clears it).
export function cleanSiteSettings(input, prev = { title: '', faviconUrl: '' }) {
  const next = { title: prev.title || '', faviconUrl: prev.faviconUrl || '' };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return next;
  if ('title' in input) {
    next.title = String(input.title || '').trim().slice(0, SITE_TITLE_MAX);
  }
  if ('faviconUrl' in input) {
    const raw = String(input.faviconUrl || '').trim();
    if (raw === '') next.faviconUrl = '';
    else if (isSafeFaviconUrl(raw)) next.faviconUrl = raw;
  }
  return next;
}

// Browser-tab title for a storefront page: the owner's site title
// wins (WordPress behaviour), else the page's own title.
export function storefrontTitle(page, owner) {
  const site = getSiteSettings(owner);
  return site.title || page?.title || 'পেজ পাওয়া যায়নি';
}

// Next.js metadata for a tenant storefront page (landing page +
// thank-you). Favicon icons are only emitted when the owner set
// one, so the platform default stays untouched otherwise.
export function storefrontMetadata(page, owner) {
  if (!page) return { title: 'পেজ পাওয়া যায়নি' };
  const { faviconUrl } = getSiteSettings(owner);
  const meta = { title: storefrontTitle(page, owner) };
  // Phase 23 research: Meta domain verification meta tag (content
  // value saved in the Facebook tab; re-validated here before head).
  const dv = owner?.modules?.marketing?.fbDomainVerification;
  if (typeof dv === 'string' && /^[A-Za-z0-9._-]{4,200}$/.test(dv)) {
    meta.other = { 'facebook-domain-verification': dv };
  }
  if (faviconUrl) {
    meta.icons = { icon: faviconUrl, shortcut: faviconUrl, apple: faviconUrl };
  }
  return meta;
}
