// Phase 25 — server-side rendering of owner design sections.
// Full markup/CSS/JS lives in design-library-data.json (kept out
// of the dashboard bundle; editor uses design-library-meta.json).
import data from './design-library-data.js';
import { cleanHexColor } from './design-library.js';

const BY_ID = new Map(data.designs.map((d) => [d.id, d]));

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderDesign(sectionData, uid) {
  const design = BY_ID.get(sectionData?.designId);
  if (!design) return null;
  const fields = sectionData.fields || {};
  let html = design.html;
  for (const f of design.fields) {
    const v = fields[f.key] ?? f.default;
    html = html.split(`{{${f.key}}}`).join(escapeHtml(v));
  }
  html = html.split('{{uid}}').join(uid);
  // Template photos are packed in code and served via /api/img;
  // stored field values keep the short /template-assets/... path.
  html = html.split('/template-assets/').join('/api/img/template-assets/');
  const js = design.js ? design.js.split('{{uid}}').join(uid) : '';
  return { design, css: design.css, html, js };
}

export { cleanHexColor };
