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
    const s = { type: raw.type, data: isPlainObject(raw.data) ? raw.data : {} };
    if (raw.hidden === true) s.hidden = true;
    out.push(s);
  }
  return out;
}

// What the public page renders: sanitised + hidden sections removed.
export function visibleSections(sections) {
  return sanitizeSections(sections).filter((s) => !s.hidden);
}
