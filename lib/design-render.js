// Phase 25 — server-side rendering of owner design sections.
// Full markup/CSS/JS lives in design-library-data.json (kept out
// of the dashboard bundle; editor uses design-library-meta.json).
import data from './design-library-data.js';
import { cleanHexColor } from './design-library.js';
import { fieldStyleCss, cleanFieldLink } from './section-styles.js';

const BY_ID = new Map(data.designs.map((d) => [d.id, d]));

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Phase 28: text/textarea placeholders always sit in text context
// (verified across all designs — only image fields are inside
// attributes), so they can be wrapped in a span carrying the
// field's element style, and in the editor a data-ws-field marker
// for click-to-edit. Storefront wraps only styled fields, so
// unstyled pages render byte-identical to Phase 25.
export function renderDesign(sectionData, uid, { annotate = false } = {}) {
  const design = BY_ID.get(sectionData?.designId);
  if (!design) return null;
  const fields = sectionData.fields || {};
  const styles = sectionData.styles || {};
  const links = sectionData.links || {};
  let html = design.html;
  for (const f of design.fields) {
    const v = fields[f.key] ?? f.default;
    let replacement = escapeHtml(v);
    if (f.kind !== 'image') {
      const css = fieldStyleCss(styles[f.key]);
      // Phase 29: an owner-set link turns the text into an anchor;
      // a mobile font size adds the data-ws-fs marker the CSS keys
      // the responsive size off.
      const href = cleanFieldLink(links[f.key]);
      if (annotate || css || href) {
        const marker = annotate ? ` data-ws-field="${f.key}"` : '';
        const fs = styles[f.key]?.fontSizeMobile ? ' data-ws-fs=""' : '';
        const style = css ? ` style="${css}"` : '';
        replacement = href
          ? `<a href="${escapeHtml(href)}"${marker}${fs}${style}>${replacement}</a>`
          : `<span${marker}${fs}${style}>${replacement}</span>`;
      }
    }
    html = html.split(`{{${f.key}}}`).join(replacement);
    // Image fields live inside src="…": tag the img itself so a
    // click in the editor preview selects the image field.
    if (annotate && f.kind === 'image' && replacement) {
      html = html.split(`src="${replacement}"`)
        .join(`src="${replacement}" data-ws-field="${f.key}"`);
    }
  }
  html = html.split('{{uid}}').join(uid);
  // Template photos are packed in code and served via /api/img;
  // stored field values keep the short /template-assets/... path.
  html = html.split('/template-assets/').join('/api/img/template-assets/');
  const js = design.js ? design.js.split('{{uid}}').join(uid) : '';
  return { design, css: design.css, html, js };
}

export { cleanHexColor };
