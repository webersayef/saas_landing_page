// Phase 40 — owner-managed homepage/picker demo template cards.
// Stored in the global settings record (saas_settings.data.demoTemplates
// jsonb / JSON store settings) — NO new table, NO SQL. Each entry
// points at a real importable templateId, so the picker import flow
// keeps working; the owner controls the framed photo, display name,
// preview link, order and visibility from Super Admin. When nothing
// is stored (or everything stored is invalid) the current six
// pre-built templates are the fallback, exactly as Phase 39 shipped.

export const DEMO_TEMPLATE_IDS = [
  'tpl-honey', 'tpl-smartwatch', 'tpl-attar',
  'tpl-skincare', 'tpl-ebook', 'tpl-panjabi',
];
const BN_NUM = ['১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯', '১০'];

export function defaultDemoTemplates() {
  return DEMO_TEMPLATE_IDS.map((id, i) => ({
    key: id,
    templateId: id,
    name: `ল্যান্ডিং পেজ ${BN_NUM[i]}`,
    photoUrl: `/api/img/template-thumbs/${id}.jpg?v=5`,
    previewUrl: '',
    visible: true,
    sort: i + 1,
  }));
}

function safeUrl(url, { allowRelative = true } = {}) {
  const u = String(url || '').trim().slice(0, 600);
  if (!u) return '';
  if (allowRelative && u.startsWith('/') && !u.startsWith('//') && !u.includes('..')) return u;
  try {
    const p = new URL(u);
    return p.protocol === 'https:' || p.protocol === 'http:' ? u : '';
  } catch { return ''; }
}

// Sanitise owner-submitted entries. templateId must be a known
// importable template (the picker imports by it); unknown entries
// are dropped rather than breaking the homepage.
export function cleanDemoTemplates(input, knownIds = DEMO_TEMPLATE_IDS) {
  if (!Array.isArray(input)) return null;
  const seen = new Set();
  const out = [];
  for (const raw of input.slice(0, 24)) {
    if (!raw || typeof raw !== 'object') continue;
    const templateId = String(raw.templateId || '').trim();
    if (!knownIds.includes(templateId)) continue;
    let key = String(raw.key || templateId).trim().toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || templateId;
    if (seen.has(key)) key = `${key}-${out.length + 1}`;
    seen.add(key);
    out.push({
      key,
      templateId,
      name: String(raw.name || '').trim().slice(0, 80) || 'ল্যান্ডিং পেজ',
      // Phase 76: old stored /api/img/... thumb URLs rewrite to the
    // static public file (CDN-served, loads even when the API route
    // is slow); owner-uploaded custom photos stay untouched.
    photoUrl: (safeUrl(raw.photoUrl) || '').replace(/^\/template-thumbs\//, '/api/img/template-thumbs/').replace('?v=4', '?v=5')
      || `/api/img/template-thumbs/${templateId}.jpg?v=5`,
      previewUrl: safeUrl(raw.previewUrl),
      visible: raw.visible !== false,
      sort: Number.isFinite(Number(raw.sort)) ? Number(raw.sort) : out.length + 1,
    });
  }
  return out.length ? out.sort((a, b) => a.sort - b.sort) : null;
}

// Effective list for rendering: stored list wins, else the six.
export function effectiveDemoTemplates(stored, knownIds) {
  return cleanDemoTemplates(stored, knownIds) || defaultDemoTemplates();
}

export function visibleDemoTemplates(stored, knownIds) {
  return effectiveDemoTemplates(stored, knownIds).filter((t) => t.visible);
}

export function demoPreviewHref(entry) {
  return entry?.previewUrl || `/preview/${entry?.templateId}`;
}
