// Phase 28 — per-field element styles (Elementor-style Style tab).
// Stored inside section.data.styles[fieldKey] = { color, fontSize,
// fontWeight, align, bg } — sections already persist as jsonb, so
// no SQL. Pure functions shared by editor, API sanitiser, renderer
// and tests. Only whitelisted, validated values survive.

const HEX = /^#[0-9a-fA-F]{6}$/;
const KEY = /^[A-Za-z0-9_]{1,40}$/;
const WEIGHTS = [400, 500, 600, 700, 800, 900];
const ALIGNS = ['left', 'center', 'right'];

export function cleanFieldStyle(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const out = {};
  if (typeof input.color === 'string' && HEX.test(input.color.trim())) {
    out.color = input.color.trim().toLowerCase();
  }
  if (typeof input.bg === 'string' && HEX.test(input.bg.trim())) {
    out.bg = input.bg.trim().toLowerCase();
  }
  const size = Number(input.fontSize);
  if (Number.isFinite(size) && size >= 10 && size <= 80) {
    out.fontSize = Math.round(size);
  }
  const weight = Number(input.fontWeight);
  if (WEIGHTS.includes(weight)) out.fontWeight = weight;
  if (ALIGNS.includes(input.align)) out.align = input.align;
  return Object.keys(out).length ? out : null;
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

// React inline-style object for a cleaned field style ({} if none).
export function fieldStyleObject(style) {
  const s = cleanFieldStyle(style);
  if (!s) return {};
  const out = {};
  if (s.color) out.color = s.color;
  if (s.bg) out.backgroundColor = s.bg;
  if (s.fontSize) out.fontSize = `${s.fontSize}px`;
  if (s.fontWeight) out.fontWeight = s.fontWeight;
  if (s.align) out.textAlign = s.align;
  return out;
}

// CSS declaration string (design-section span wrapping).
export function fieldStyleCss(style) {
  const s = cleanFieldStyle(style);
  if (!s) return '';
  const parts = [];
  if (s.color) parts.push(`color:${s.color}`);
  if (s.bg) parts.push(`background-color:${s.bg}`);
  if (s.fontSize) parts.push(`font-size:${s.fontSize}px`);
  if (s.fontWeight) parts.push(`font-weight:${s.fontWeight}`);
  if (s.align) parts.push(`text-align:${s.align}`);
  return parts.join(';');
}
