// Phase 25 — owner's design library (6 pre-built landing pages +
// 48 section designs, 8 categories × 6 styles), extracted from his
// supplied HTML/CSS/JS into lib/design-library-data.json.
//
// Each design is structured data, not raw HTML pasted blindly:
//  - html carries {{fN}} placeholders for every editable text/image
//  - fields[] is the editor schema (label/kind/default)
//  - css colours are tokenised to var(--ws-theme) with per-colour
//    hue offsets, so the page theme colour recolours the whole
//    page while the default rendering stays hubhu (identical) to
//    his design; a section may override with its own colour
//  - js is uid-scoped so the same design can appear twice on a page
import data from './design-library-meta.js';
import { cleanFieldStyles, cleanFieldLinks, cleanSocialLinks, cleanDeletedFields } from './section-styles.js';

export const DESIGN_CATEGORIES = data.categories;
export const DESIGN_TEMPLATES = data.templates;
const BY_ID = new Map(data.designs.map((d) => [d.id, d]));

export function getDesign(id) {
  return BY_ID.get(id) || null;
}

export function libraryDesigns(category) {
  return data.designs.filter(
    (d) => d.category === category && !d.id.startsWith('tpl-'),
  );
}

export function isDesignId(id) {
  return BY_ID.has(id);
}

const BN = '০১২৩৪৫৬৭৮৯';
export function toBnDigits(s) {
  return String(s).replace(/\d/g, (d) => BN[Number(d)]);
}
function parseBnNumber(s) {
  const en = String(s).replace(/[০-৯]/g, (c) => String(BN.indexOf(c)));
  const n = parseInt(en.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}
function formatBnPrice(n) {
  return toBnDigits(Number(n).toLocaleString('en-IN')) + '৳';
}

// Build a stored design section with product-bound defaults:
// images cycle from the product gallery, price-like texts bind to
// the product's offer/regular price (largest = regular, rest =
// offer). Without a product the design's own copy stays.
export function newDesignSection(designId, product = null) {
  const design = getDesign(designId);
  if (!design) return null;
  const fields = {};
  const images = product
    ? (Array.isArray(product.images) && product.images.length
        ? product.images
        : (product.imageUrl ? [product.imageUrl] : []))
    : [];
  let imgIdx = 0;
  const priceFields = design.fields.filter(
    (f) => f.kind !== 'image' && /৳/.test(f.default) && parseBnNumber(f.default),
  );
  const maxPrice = priceFields.length
    ? Math.max(...priceFields.map((f) => parseBnNumber(f.default)))
    : 0;
  for (const f of design.fields) {
    let v = f.default;
    if (f.kind === 'image' && images.length) {
      v = images[imgIdx++ % images.length];
    } else if (product?.price && priceFields.includes(f)) {
      const isRegular = parseBnNumber(f.default) === maxPrice
        && product.regularPrice > product.price;
      v = formatBnPrice(isRegular ? product.regularPrice : product.price);
    }
    fields[f.key] = v;
  }
  return { type: 'design', data: { designId, fields, color: '' } };
}

const HEX = /^#[0-9a-fA-F]{6}$/;
export function cleanHexColor(v) {
  return typeof v === 'string' && HEX.test(v.trim()) ? v.trim().toLowerCase() : '';
}

// Normalise a stored/submitted design section: known designId only,
// string fields capped, colour hex-only. Unknown design → null.
export function sanitizeDesignData(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const design = getDesign(input.designId);
  if (!design) return null;
  const raw = input.fields && typeof input.fields === 'object' ? input.fields : {};
  const fields = {};
  for (const f of design.fields) {
    const v = raw[f.key];
    fields[f.key] = typeof v === 'string' ? v.slice(0, 2000) : f.default;
  }
  return { designId: design.id, fields, color: cleanHexColor(input.color), styles: cleanFieldStyles(input.styles), links: cleanFieldLinks(input.links), socialLinks: cleanSocialLinks(input.socialLinks), deleted: cleanDeletedFields(input.deleted) };
}
