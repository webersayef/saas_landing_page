// Rich text (Phase 53) — PURE module, no deps. Product short/long
// descriptions are edited with a small contentEditable toolbar
// (components/RichTextEditor.js) and stored as HTML. Everything
// stored or rendered passes through sanitizeRichHtml: only a small
// formatting whitelist survives (bold/italic/underline/strike,
// headings, lists, links, text colour, alignment) — scripts,
// event handlers, iframes and javascript: URLs never do, so a
// description can never inject code into a customer's page.
// Legacy plain-text descriptions keep working: richTextToHtml
// escapes them and turns newlines into <br>.

const ALLOWED_TAGS = new Set([
  'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'br', 'p', 'div',
  'span', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'a', 'font',
]);
// Tags whose CONTENT is dropped too, not just the tag itself.
const DROP_CONTENT_TAGS = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'form', 'svg',
  'math', 'template', 'noscript', 'title', 'textarea', 'select',
  'button', 'input', 'link', 'meta', 'img', 'video', 'audio',
]);

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function decodeEntities(s) {
  return String(s)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    });
}

// A colour the toolbar may produce: #rgb/#rrggbb or rgb()/rgba().
function cleanColor(value) {
  const v = String(value || '').trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(v) || /^#[0-9a-f]{6}$/.test(v)) return v;
  const m = v.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/);
  if (m && [m[1], m[2], m[3]].every((n) => Number(n) <= 255)) return v.replace(/\s+/g, '');
  return '';
}

// Keep only colour / size / alignment from a style attr. Font size
// (Phase 54 size −/+) survives only as a sane px value, 10–40.
function cleanStyle(style) {
  const out = [];
  for (const part of String(style || '').split(';')) {
    const [rawProp, ...rest] = part.split(':');
    const prop = String(rawProp || '').trim().toLowerCase();
    const val = rest.join(':').trim();
    if (prop === 'color' || prop === 'background-color') {
      const c = cleanColor(val);
      if (c) out.push(`${prop}:${c}`);
    } else if (prop === 'font-size') {
      const m = val.toLowerCase().match(/^(\d{1,2}(?:\.\d+)?)px$/);
      if (m && Number(m[1]) >= 10 && Number(m[1]) <= 40) out.push(`font-size:${Number(m[1])}px`);
    } else if (prop === 'text-align' && /^(left|center|right|justify)$/.test(val.toLowerCase())) {
      out.push(`text-align:${val.toLowerCase()}`);
    } else if (prop === 'font-weight' && /^(bold|[1-9]00)$/.test(val.toLowerCase())) {
      out.push(`font-weight:${val.toLowerCase()}`);
    } else if (prop === 'font-style' && val.toLowerCase() === 'italic') {
      out.push('font-style:italic');
    } else if (prop === 'text-decoration' || prop === 'text-decoration-line') {
      const v = val.toLowerCase();
      if (/^(underline|line-through|underline line-through|line-through underline)$/.test(v)) {
        out.push(`text-decoration:${v}`);
      }
    }
  }
  return out.join(';');
}

function cleanHref(href) {
  const v = decodeEntities(String(href || '')).trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(v)) return v;
  return '';
}

function parseAttrs(attrText) {
  const attrs = {};
  const re = /([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m;
  while ((m = re.exec(attrText)) !== null) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

// Sanitise editor HTML down to the formatting whitelist.
export function sanitizeRichHtml(html) {
  let s = String(html ?? '');
  // Drop comments and dangerous elements with their content.
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  for (const tag of DROP_CONTENT_TAGS) {
    s = s.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}\\s*>`, 'gi'), '');
    s = s.replace(new RegExp(`</?${tag}\\b[^>]*/?>`, 'gi'), '');
  }
  const out = [];
  const tokenRe = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s[^<>]*)?)\s*\/?>|([^<]+)|</g;
  let m;
  while ((m = tokenRe.exec(s)) !== null) {
    if (m[4] !== undefined) { // text node
      out.push(escapeHtml(decodeEntities(m[4])));
      continue;
    }
    if (m[2] === undefined) { out.push('&lt;'); continue; }
    const closing = m[1] === '/';
    let tag = m[2].toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) continue; // unwrap: keep inner text
    if (tag === 'font') tag = 'span'; // execCommand foreColor legacy
    if (tag === 'br') { out.push('<br>'); continue; }
    if (closing) { out.push(`</${tag}>`); continue; }
    const attrs = parseAttrs(m[3] || '');
    const kept = [];
    const style = cleanStyle(attrs.style);
    if (style) kept.push(`style="${escapeHtml(style)}"`);
    // <font color="…"> from older browsers → span style colour.
    if (m[2].toLowerCase() === 'font' && attrs.color && !style.includes('color:')) {
      const c = cleanColor(attrs.color);
      if (c) kept.push(`style="color:${c}"`);
    }
    if (tag === 'a') {
      const href = cleanHref(attrs.href);
      if (href) kept.push(`href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"`);
    }
    if (attrs.align && /^(left|center|right|justify)$/i.test(attrs.align) && !style.includes('text-align')) {
      kept.push(`style="text-align:${attrs.align.toLowerCase()}"`);
    }
    out.push(`<${tag}${kept.length ? ` ${kept.join(' ')}` : ''}>`);
  }
  return out.join('')
    .replace(/(<br>\s*)+$/g, '')
    .replace(/^(<br>\s*)+/g, '')
    .trim();
}

// True when the stored value already carries formatting markup.
export function isRichHtml(value) {
  return /<(b|strong|i|em|u|s|br|p|div|span|h[234]|ul|ol|li|a|font)\b[^>]*>/i.test(String(value ?? ''));
}

// Render-ready HTML for a stored description: sanitised markup, or
// escaped plain text with line breaks (legacy products).
export function richTextToHtml(value) {
  const s = String(value ?? '').trim();
  if (!s) return '';
  if (isRichHtml(s)) return sanitizeRichHtml(s);
  return escapeHtml(s).replace(/\r?\n/g, '<br>');
}

// Plain-text view (lists, search, template headlines): tags gone,
// block ends become spaces, entities decoded.
export function stripRichText(value) {
  const s = String(value ?? '');
  if (!isRichHtml(s)) return s.trim();
  return decodeEntities(
    sanitizeRichHtml(s)
      .replace(/<br>/g, ' ')
      .replace(/<\/(p|div|li|h[234])>/g, ' ')
      .replace(/<[^>]+>/g, ''),
  ).replace(/\s+/g, ' ').trim();
}

// Normalise a description for storage: sanitised HTML, or '' when
// it carries no visible text at all.
export function cleanRichText(value, max) {
  const raw = String(value ?? '');
  if (raw.length > max) return null;
  const html = isRichHtml(raw) ? sanitizeRichHtml(raw) : raw.trim();
  if (!stripRichText(html)) return '';
  return html;
}
