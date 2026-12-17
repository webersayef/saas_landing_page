// Phase 28 — per-field element styles (Elementor-style Style tab).
// Stored inside section.data.styles[fieldKey] = { color, fontSize,
// fontSizeMobile, fontWeight, align, bg, marginTop, marginBottom,
// marginLeft, marginRight, paddingTop, ... } — sections already
// persist as jsonb, so no SQL. Pure functions shared by editor, API
// sanitiser, renderer and tests. Only whitelisted, validated values
// survive.
//
// Phase 29: font size is separate for desktop and mobile, margin /
// padding controls join the Style tab, and a text field can carry a
// link (section.data.links[fieldKey], sanitised by cleanFieldLinks).

const HEX = /^#[0-9a-fA-F]{6}$/;
const KEY = /^[A-Za-z0-9_]{1,40}$/;
const WEIGHTS = [400, 500, 600, 700, 800, 900];
const ALIGNS = ['left', 'center', 'right'];
const SIDES = ['Top', 'Bottom', 'Left', 'Right'];

function cleanSize(value) {
  const size = Number(value);
  return Number.isFinite(size) && size >= 10 && size <= 80
    ? Math.round(size) : null;
}

function cleanSpace(value, min) {
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= 160 ? Math.round(n) : null;
}

function cleanImageWidth(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 10 && n <= 100 ? Math.round(n) : null;
}

function cleanImageHeight(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 60 && n <= 1200 ? Math.round(n) : null;
}

// Phase 34 (owner): overall image size — one scale % shrinks/grows
// width AND height together proportionally (height stays auto, so
// no cropping), always centre-aligned. Separate width/height
// controls remain; an explicit width wins over the scale width,
// an explicit height wins over the proportional auto height.
function cleanImageScale(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 10 && n <= 100 ? Math.round(n) : null;
}

export function cleanFieldStyle(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const out = {};
  if (typeof input.color === 'string' && HEX.test(input.color.trim())) {
    out.color = input.color.trim().toLowerCase();
  }
  if (typeof input.bg === 'string' && HEX.test(input.bg.trim())) {
    out.bg = input.bg.trim().toLowerCase();
  }
  const size = cleanSize(input.fontSize);
  if (size) out.fontSize = size;
  const sizeMobile = cleanSize(input.fontSizeMobile);
  if (sizeMobile) out.fontSizeMobile = sizeMobile;
  const weight = Number(input.fontWeight);
  if (WEIGHTS.includes(weight)) out.fontWeight = weight;
  if (ALIGNS.includes(input.align)) out.align = input.align;
  const imageWidth = cleanImageWidth(input.imageWidth);
  if (imageWidth) out.imageWidth = imageWidth;
  const imageHeight = cleanImageHeight(input.imageHeight);
  if (imageHeight) out.imageHeight = imageHeight;
  const imageScale = cleanImageScale(input.imageScale);
  if (imageScale) out.imageScale = imageScale;
  if (['cover', 'contain', 'fill'].includes(input.imageFit)) out.imageFit = input.imageFit;
  for (const side of SIDES) {
    const margin = cleanSpace(input[`margin${side}`], -80);
    if (margin !== null) out[`margin${side}`] = margin;
    const padding = cleanSpace(input[`padding${side}`], 0);
    if (padding !== null) out[`padding${side}`] = padding;
  }
  return Object.keys(out).length ? out : null;
}

// Phase 29c: whole-section background colour (Style tab), stored
// at section level as section.bg so it works for classic, design
// and code-box sections alike. Valid hex → lowercase, else ''.
export function cleanSectionColor(value) {
  return typeof value === 'string' && HEX.test(value.trim())
    ? value.trim().toLowerCase() : '';
}

export function cleanSectionBg(value) {
  return typeof value === 'string' && HEX.test(value.trim())
    ? value.trim().toLowerCase() : '';
}

// { fieldKey: style } with every entry validated; {} when nothing valid.
export function cleanFieldStyles(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    if (!KEY.test(key)) continue;
    const style = cleanFieldStyle(value);
    if (style) out[key] = style;
  }
  return out;
}

// A field link must be a safe destination: http(s), tel:, mailto:,
// an in-page #anchor or a site-relative /path. javascript:/data:
// and friends never survive.
export function cleanFieldLink(value) {
  const url = String(value || '').trim().slice(0, 500);
  if (!url) return '';
  if (/^(https?:\/\/|tel:|mailto:|#|\/)/i.test(url)) return url;
  return '';
}

// { fieldKey: url } with every entry validated; {} when nothing valid.
export function cleanFieldLinks(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    if (!KEY.test(key)) continue;
    const url = cleanFieldLink(value);
    if (url) out[key] = url;
  }
  return out;
}

// Phase 40: social icon links (footer designs carry icon anchors
// with aria-label="Facebook" etc. and no editable field). Stored as
// data.socialLinks = { facebook: url, youtube: url, … }.
export const SOCIAL_NETWORKS = [
  'facebook', 'messenger', 'youtube', 'instagram', 'tiktok',
  'whatsapp', 'telegram', 'linkedin', 'twitter', 'email',
];
export function cleanSocialLinks(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const out = {};
  for (const net of SOCIAL_NETWORKS) {
    const url = cleanFieldLink(input[net]);
    if (url) out[net] = url;
  }
  return out;
}

// Phase 40: fields deleted line-by-line (right-click Delete on one
// line/element). data.deleted = [fieldKey, …] (+ 'social:<network>').
export function cleanDeletedFields(input) {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.map((x) => String(x || ''))
    .filter((x) => /^[A-Za-z0-9_]{1,40}$/.test(x)
      || /^social:[a-z]{3,12}$/.test(x)))].slice(0, 60);
}

// React inline-style object for a cleaned field style ({} if none).
// With a mobile size the font size rides in CSS variables and the
// element carries data-ws-fs (see fieldStyleAttrs): globals.css
// applies --ws-fs-d on desktop and --ws-fs-m under the mobile
// breakpoint (and inside the editor's 390px phone frame).
export function fieldStyleObject(style) {
  const s = cleanFieldStyle(style);
  if (!s) return {};
  const out = {};
  if (s.color) out.color = s.color;
  if (s.bg) out.backgroundColor = s.bg;
  if (s.fontSizeMobile) {
    if (s.fontSize) out['--ws-fs-d'] = `${s.fontSize}px`;
    out['--ws-fs-m'] = `${s.fontSizeMobile}px`;
  } else if (s.fontSize) {
    out.fontSize = `${s.fontSize}px`;
  }
  if (s.fontWeight) out.fontWeight = s.fontWeight;
  if (s.align) out.textAlign = s.align;
  const imgWidth = s.imageWidth || s.imageScale;
  if (imgWidth) out.width = `${imgWidth}%`;
  if (s.imageHeight) out.height = `${s.imageHeight}px`;
  else if (s.imageScale) { out.height = 'auto'; out.aspectRatio = 'auto'; }
  if (imgWidth || s.imageHeight) {
    out.maxWidth = '100%';
    out.objectFit = s.imageFit || 'cover';
    // Phase 34 (owner): centre always — shrinking pulls in from
    // BOTH sides toward the centre, never left-aligned. Explicit
    // margin controls below still override their own side.
    out.display = 'block';
    out.marginLeft = 'auto';
    out.marginRight = 'auto';
  }
  for (const side of SIDES) {
    if (s[`margin${side}`] !== undefined) out[`margin${side}`] = `${s[`margin${side}`]}px`;
    if (s[`padding${side}`] !== undefined) out[`padding${side}`] = `${s[`padding${side}`]}px`;
  }
  return out;
}

// Extra attributes a styled element needs (the responsive-font
// marker). Spread alongside the style; {} when not needed.
export function fieldStyleAttrs(style) {
  const s = cleanFieldStyle(style);
  return s?.fontSizeMobile ? { 'data-ws-fs': '' } : {};
}

// Phase 31 — right-click Copy / Paste Style / Delete in the
// editor canvas. Copy reads the existing style model only:
// a field element copies section.data.styles[field]; a whole
// section copies its background ({ bg }). {} means "copied the
// default look" — pasting it clears the target's custom style,
// which is still a real paste (distinct from nothing copied).
export function copiedStyleFor(section, field) {
  if (!section) return {};
  if (field) return cleanFieldStyle(section.data?.styles?.[field]) || {};
  const out = {};
  const bg = cleanSectionBg(section.bg);
  const color = cleanSectionColor(section.color || section.data?.color);
  if (bg) out.bg = bg;
  if (color) out.color = color;
  return out;
}

// Paste a copied style onto a field element (styles[field]) or a
// whole section (section.bg — only the bg part can apply there).
// Immutable; out-of-range / missing target returns the list as-is.
export function applyCopiedStyle(sections, sec, field, copied) {
  if (!Array.isArray(sections) || !sections[sec]) return sections;
  const style = cleanFieldStyle(copied) || {};
  return sections.map((s, i) => {
    if (i !== sec) return s;
    if (!field) {
      const next = { ...s };
      if (style.bg) next.bg = style.bg; else delete next.bg;
      if (s.type === 'design') {
        next.data = { ...(s.data || {}), color: style.color || '' };
      } else if (style.color) next.color = style.color;
      else delete next.color;
      return next;
    }
    const data = { ...(s.data || {}) };
    const styles = { ...(data.styles || {}) };
    if (Object.keys(style).length) styles[field] = style;
    else delete styles[field];
    data.styles = styles;
    return { ...s, data };
  });
}

// Right-click Delete on ONE line/element (Phase 40, owner): only
// that line goes, never the whole section. Cases:
//  - 'items:2' (classic list line) → that array entry is removed
//  - 'social:facebook' → that icon is marked deleted
//  - design field → value cleared + key in data.deleted, so the
//    renderer hides the line's row/box, not just its text
//  - classic field → cleared sensibly as before
// Section-level delete stays the editor's removeSection + confirm.
export function clearElementField(sections, sec, field) {
  if (!Array.isArray(sections) || !sections[sec] || !field) return sections;
  return sections.map((s, i) => {
    if (i !== sec) return s;
    const data = { ...(s.data || {}) };
    const itemMatch = /^([A-Za-z0-9_]+):(\d+)$/.exec(field);
    if (field.startsWith('social:')) {
      data.deleted = cleanDeletedFields([...(data.deleted || []), field]);
      if (data.socialLinks) {
        const links = { ...data.socialLinks };
        delete links[field.slice(7)];
        data.socialLinks = links;
      }
    } else if (itemMatch && Array.isArray(data[itemMatch[1]])) {
      const key = itemMatch[1];
      data[key] = data[key].filter((_, n) => n !== Number(itemMatch[2]));
    } else if (s.type === 'design') {
      data.fields = { ...(data.fields || {}), [field]: '' };
      data.deleted = cleanDeletedFields([...(data.deleted || []), field]);
    } else {
      const v = data[field];
      data[field] = Array.isArray(v) ? []
        : typeof v === 'number' ? 0
        : typeof v === 'boolean' ? false : '';
      data.deleted = cleanDeletedFields([...(data.deleted || []), field]);
    }
    if (data.styles) {
      const styles = { ...data.styles };
      delete styles[field];
      data.styles = styles;
    }
    if (data.links) {
      const links = { ...data.links };
      delete links[field];
      data.links = links;
    }
    return { ...s, data };
  });
}

// CSS declaration string (design-section span wrapping).
export function fieldStyleCss(style) {
  const s = cleanFieldStyle(style);
  if (!s) return '';
  const parts = [];
  if (s.color) parts.push(`color:${s.color}`);
  if (s.bg) parts.push(`background-color:${s.bg}`);
  if (s.fontSizeMobile) {
    if (s.fontSize) parts.push(`--ws-fs-d:${s.fontSize}px`);
    parts.push(`--ws-fs-m:${s.fontSizeMobile}px`);
  } else if (s.fontSize) {
    parts.push(`font-size:${s.fontSize}px`);
  }
  if (s.fontWeight) parts.push(`font-weight:${s.fontWeight}`);
  if (s.align) parts.push(`text-align:${s.align}`);
  const imgWidth = s.imageWidth || s.imageScale;
  if (imgWidth) parts.push(`width:${imgWidth}%!important`);
  if (s.imageHeight) parts.push(`height:${s.imageHeight}px!important`);
  else if (s.imageScale) parts.push('height:auto!important', 'aspect-ratio:auto!important');
  if (imgWidth || s.imageHeight) {
    parts.push('max-width:100%!important');
    parts.push(`object-fit:${s.imageFit || 'cover'}!important`);
    // Centre always (Phase 34) — auto side margins, unless the
    // owner set that side's margin explicitly (emitted below).
    parts.push('display:block!important');
    if (s.marginLeft === undefined) parts.push('margin-left:auto!important');
    if (s.marginRight === undefined) parts.push('margin-right:auto!important');
  }
  for (const side of SIDES) {
    const m = s[`margin${side}`];
    if (m !== undefined) parts.push(`margin-${side.toLowerCase()}:${m}px`);
    const p = s[`padding${side}`];
    if (p !== undefined) parts.push(`padding-${side.toLowerCase()}:${p}px`);
  }
  return parts.join(';');
}
