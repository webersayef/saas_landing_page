// Page-section editing logic — pure functions (no next/*, no store), so the
// dashboard editor, the tenant API and the tests all share one behaviour.
//
// A stored section is { type, data, hidden? }:
//  - type   — one of SECTIONS keys in lib/templates.js
//  - data   — the section's editable fields (plain object)
//  - hidden — optional; true means "keep in the page but don't render"
// All helpers are immutable: they return a new array (React-state friendly)
// and never mutate the input.

import { SECTIONS } from './templates.js';
import { sanitizeCodeBoxData } from './code-box.js';
import { sanitizeDesignData } from './design-library.js';
import { cleanFieldStyles, cleanFieldLinks, cleanSectionBg, cleanSectionColor, cleanSocialLinks, cleanDeletedFields } from './section-styles.js';

export function isKnownSectionType(type) {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(SECTIONS, type);
}

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function inRange(sections, index) {
  return Array.isArray(sections) && Number.isInteger(index) && index >= 0 && index < sections.length;
}

// Build a fresh section of a known type with the renderer's default data.
// Returns null for an unknown type.
export function newSection(type, product = null) {
  if (!isKnownSectionType(type)) return null;
  return { type, data: SECTIONS[type].defaults(product) };
}

// Append a new section of the given type. Unknown type → list unchanged.
export function addSection(sections, type, product = null) {
  const list = Array.isArray(sections) ? sections : [];
  const s = newSection(type, product);
  return s ? [...list, s] : [...list];
}

// Insert a new section of the given type AT index (0 = very top,
// sections.length = very bottom; out-of-range clamps). This is the
// editor's "+ সেকশন যোগ করুন" bar between sections. Unknown type →
// list unchanged.
export function insertSection(sections, type, index, product = null) {
  const list = Array.isArray(sections) ? [...sections] : [];
  const s = newSection(type, product);
  if (!s) return list;
  const at = Number.isInteger(index) ? Math.min(list.length, Math.max(0, index)) : list.length;
  list.splice(at, 0, s);
  return list;
}

// Drag-and-drop reorder: move the section at `from` so it ends up at
// index `to` in the resulting list. Out-of-range → list unchanged.
export function reorderSection(sections, from, to) {
  const list = Array.isArray(sections) ? [...sections] : [];
  if (!inRange(list, from) || !inRange(list, to) || from === to) return list;
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
  return list;
}

// Duplicate the section at index: a deep copy (data, styles,
// links, bg, hidden — everything) inserted right below the
// original. Deep-copied so editing the copy never touches the
// original. Out-of-range → list unchanged. (Phase 31b:
// right-click Duplicate in the editor canvas.)
export function duplicateSection(sections, index) {
  if (!inRange(sections, index)) return [...(sections || [])];
  const list = [...sections];
  list.splice(index + 1, 0, JSON.parse(JSON.stringify(sections[index])));
  return list;
}

// Remove the section at index. Out-of-range → list unchanged.
export function removeSection(sections, index) {
  if (!inRange(sections, index)) return [...(sections || [])];
  return sections.filter((_, i) => i !== index);
}

// Move the section at index one step (-1 = up, +1 = down). At the edges or
// out-of-range → list unchanged.
export function moveSection(sections, index, dir) {
  const list = Array.isArray(sections) ? [...sections] : [];
  const target = index + (dir < 0 ? -1 : 1);
  if (!inRange(list, index) || !inRange(list, target)) return list;
  [list[index], list[target]] = [list[target], list[index]];
  return list;
}

// Flip a section's hidden flag (stored only when true, to keep old records
// byte-identical in shape).
export function toggleSectionHidden(sections, index) {
  if (!inRange(sections, index)) return [...(sections || [])];
  return sections.map((s, i) => {
    if (i !== index) return s;
    const next = { ...s };
    if (next.hidden) delete next.hidden; else next.hidden = true;
    return next;
  });
}

// Replace one section's data object. Non-object data is ignored.
export function setSectionData(sections, index, data) {
  if (!inRange(sections, index) || !isPlainObject(data)) return [...(sections || [])];
  return sections.map((s, i) => (i === index ? { ...s, data: { ...data } } : s));
}

// Normalise anything user-supplied into a safe stored section list:
//  - non-array → []
//  - entries that aren't objects or whose type is unknown are dropped
//    (the public renderer ignores unknown types anyway; dropping them here
//    keeps bad data out of the store entirely)
//  - data is forced to a plain object ({} when missing/invalid)
//  - hidden survives only as hidden: true
export function sanitizeSections(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const raw of input) {
    if (!isPlainObject(raw) || !isKnownSectionType(raw.type)) continue;
    // Phase 18: code-box data is normalised (string fields only,
    // length-capped, height clamped) before it reaches the store.
    let data;
    if (raw.type === 'codeBox') data = sanitizeCodeBoxData(raw.data);
    else if (raw.type === 'design') {
      data = sanitizeDesignData(raw.data);
      if (!data) continue; // unknown design id — drop
    } else {
      data = isPlainObject(raw.data) ? { ...raw.data } : {};
      // Phase 28: per-field element styles, whitelisted values only.
      if ('styles' in data) data.styles = cleanFieldStyles(data.styles);
      // Phase 29: per-field text links, safe destinations only.
      if ('links' in data) data.links = cleanFieldLinks(data.links);
      if ('socialLinks' in data) data.socialLinks = cleanSocialLinks(data.socialLinks);
      if ('deleted' in data) data.deleted = cleanDeletedFields(data.deleted);
    }
    const s = { type: raw.type, data };
    if (raw.hidden === true) s.hidden = true;
    // Phase 29c: whole-section background colour (Style tab).
    const bg = cleanSectionBg(raw.bg);
    if (bg) s.bg = bg;
    const color = cleanSectionColor(raw.color);
    if (color && raw.type !== 'design') s.color = color;
    out.push(s);
  }
  return out;
}

// What the public page renders: sanitised + hidden sections removed.
export function visibleSections(sections) {
  return sanitizeSections(sections).filter((s) => !s.hidden);
}

// Phase 48: attached products must ALWAYS show on the landing page.
// If the page has sellable products but no visible checkout/order
// section (blank page, checkout deleted/hidden), append one —
// otherwise Settings saves the product yet nothing renders.
export function hasCheckoutSection(sections, isCheckoutDesign = () => false) {
  return visibleSections(sections).some((s) => s.type === 'orderForm'
    || (s.type === 'design' && isCheckoutDesign(s.data?.designId)));
}
export function ensureCheckoutSection(sections, hasProducts, isCheckoutDesign) {
  const visible = visibleSections(sections);
  if (!hasProducts || hasCheckoutSection(sections, isCheckoutDesign)) return visible;
  return [...visible, { type: 'orderForm', data: { buttonText: 'অর্ডার কনফার্ম করুন' } }];
}
