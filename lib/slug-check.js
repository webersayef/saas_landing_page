// Phase 41 — subdomain live availability helpers (pure).
import { slugify } from './templates.js';
import { RESERVED_SUBDOMAINS } from './subdomain.js';

export function slugCandidates(base, count = 5) {
  const root = slugify(base);
  const out = [];
  const suffixes = ['bd', 'shop', 'store', 'online', 'official'];
  for (const s of suffixes) out.push(`${root}-${s}`.slice(0, 60));
  for (let i = 2; out.length < count + 5 && i < 50; i++) out.push(`${root}-${i}`);
  return [...new Set(out)].filter((s) => s !== root && !RESERVED_SUBDOMAINS.has(s)).slice(0, count + 5);
}

export async function checkSlugAvailability(raw, exists, { excludeId = null } = {}) {
  const slug = slugify(raw || '');
  if (!String(raw || '').trim() || slug === 'shop' && !String(raw).trim()) {
    return { slug, available: false, reason: 'empty', suggestions: [] };
  }
  if (RESERVED_SUBDOMAINS.has(slug)) {
    const suggestions = [];
    for (const cand of slugCandidates(slug)) {
      if (suggestions.length >= 3) break;
      if (!(await exists(cand, excludeId))) suggestions.push(cand);
    }
    return { slug, available: false, reason: 'reserved', suggestions };
  }
  const taken = await exists(slug, excludeId);
  if (!taken) return { slug, available: true, reason: 'ok', suggestions: [] };
  const suggestions = [];
  for (const cand of slugCandidates(slug)) {
    if (suggestions.length >= 3) break;
    if (!(await exists(cand, excludeId))) suggestions.push(cand);
  }
  return { slug, available: false, reason: 'taken', suggestions };
}
