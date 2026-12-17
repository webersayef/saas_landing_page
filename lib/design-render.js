// Phase 25 — server-side rendering of owner design sections.
// Full markup/CSS/JS lives in design-library-data.json (kept out
// of the dashboard bundle; editor uses design-library-meta.json).
import data from './design-library-data.js';
import { cleanHexColor } from './design-library.js';
import { fieldStyleCss, cleanFieldLink, cleanSocialLinks, cleanDeletedFields } from './section-styles.js';

const BY_ID = new Map(data.designs.map((d) => [d.id, d]));

// Phase 30 (owner screenshot): the supplied designs' inline SVG
// icons use unclosed child tags (<circle …><circle …><path …>).
// Inside SVG those nest instead of becoming siblings, and shapes
// never render their children — so the cart/phone/check icons
// showed as a single dot. Self-close every SVG shape tag and
// restore the camelCase attribute names (viewBox etc.) so the
// icons render everywhere (storefront + editor preview).
const SVG_SHAPE_TAGS = 'circle|path|rect|line|polyline|polygon|ellipse|use|stop';
export function normalizeSvgMarkup(html) {
  return String(html ?? '')
    .replace(new RegExp(`</(?:${SVG_SHAPE_TAGS})>`, 'g'), '')
    .replace(new RegExp(`<(${SVG_SHAPE_TAGS})\\b([^>]*?)(/?)>`, 'g'),
      (m, tag, attrs) => `<${tag}${attrs.replace(/\s+$/, '')} />`)
    .replace(/\bviewbox=/g, 'viewBox=')
    .replace(/\bpreserveaspectratio=/g, 'preserveAspectRatio=');
}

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
  const deleted = new Set(cleanDeletedFields(sectionData.deleted));
  let html = normalizeSvgMarkup(design.html);
  for (const f of design.fields) {
    const v = fields[f.key] ?? f.default;
    if (deleted.has(f.key) && f.kind !== 'image') {
      html = html.split(`{{${f.key}}}`).join(
        `<span data-ws-deleted="${f.key}"${annotate ? ` data-ws-field="${f.key}"` : ''}></span>`);
      continue;
    }
    let replacement = escapeHtml(v);
    if (f.kind !== 'image') {
      let css = fieldStyleCss(styles[f.key]);
      // Phase 36: button-label background must paint the whole
      // button anchor, not just the text span inside it. When the
      // placeholder sits inside an <a>, move background-color onto
      // that anchor's opening tag (merging any existing style).
      const bgMatch = css.match(/background-color:(#[0-9a-f]{6})/i);
      if (bgMatch) {
        const token = `{{${f.key}}}`;
        const at = html.indexOf(token);
        const before = at >= 0 ? html.slice(0, at) : '';
        const openAt = before.lastIndexOf('<a ');
        const closeAt = before.lastIndexOf('</a>');
        if (openAt > closeAt) {
          const tagEnd = before.indexOf('>', openAt);
          if (tagEnd > openAt) {
            const tag = before.slice(openAt, tagEnd);
            const decl = `background:${bgMatch[1]}!important`;
            const nextTag = /style="([^"]*)"/.test(tag)
              ? tag.replace(/style="([^"]*)"/, (m, v) => `style="${v};${decl}"`)
              : `${tag} style="${decl}"`;
            html = before.slice(0, openAt) + nextTag + html.slice(tagEnd);
            css = css.replace(/background-color:#[0-9a-f]{6};?/i, '').replace(/;$/, '');
          }
        }
      }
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
    if (f.kind === 'image') {
      // Image fields live inside src="…": tag/style the img itself
      // so editor click-to-edit and the Style-tab size controls
      // apply to the actual image, identically in preview/storefront.
      const css = fieldStyleCss(styles[f.key]);
      const marker = annotate ? ` data-ws-field="${f.key}"` : '';
      const style = css ? ` style="${css}"` : '';
      const imgRe = new RegExp(`<img\\b([^>]*?)src="\\{\\{${f.key}\\}\\}"([^>]*)>`, 'g');
      let replaced = false;
      html = html.replace(imgRe, (m, before, after) => {
        replaced = true;
        if (!replacement) return '';
        return `<img${before}src="${replacement}"${marker}${style}${after}>`;
      });
      if (!replaced) html = html.split(`{{${f.key}}}`).join(replacement);
    } else {
      html = html.split(`{{${f.key}}}`).join(replacement);
    }
  }
  // Phase 40: social icon anchors (aria-label="Facebook" …) get the
  // owner's link; deleted icons are removed; in the editor they are
  // click-to-edit targets (data-ws-field="social:<network>").
  const socialLinks = cleanSocialLinks(sectionData.socialLinks);
  html = html.replace(/<a\b([^>]*?)aria-label="([A-Za-z]+)"([^>]*)>/g, (m, before, label, after) => {
    const net = label.toLowerCase();
    if (deleted.has(`social:${net}`)) return '<a hidden data-ws-deleted-social="" style="display:none">';
    const href = socialLinks[net];
    let tag = `<a${before}aria-label="${label}"${after}>`;
    if (href) {
      tag = /href="[^"]*"/.test(tag)
        ? tag.replace(/href="[^"]*"/, `href="${escapeHtml(href)}"`)
        : tag.replace('<a', `<a href="${escapeHtml(href)}"`);
    }
    if (annotate) tag = tag.replace('<a', `<a data-ws-field="social:${net}"`);
    return tag;
  });
  html = html.split('{{uid}}').join(uid);
  // Template photos are packed in code and served via /api/img;
  // stored field values keep the short /template-assets/... path.
  // Phase 37: product-bound values already carry the full
  // /api/img/template-assets/... path — the old blind replace
  // doubled it to /api/img/api/img/... (404, preview images
  // missing). Collapse any doubled prefix, then rewrite only
  // bare /template-assets/ paths.
  html = html.split('/api/img/api/img/').join('/api/img/');
  html = html.replace(/(?<!\/api\/img)\/template-assets\//g, '/api/img/template-assets/');
  const js = design.js ? design.js.split('{{uid}}').join(uid) : '';
  return { design, css: design.css, html, js };
}

export { cleanHexColor };
