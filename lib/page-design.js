// Phase 17 — per-page landing design choices.
//
// The owner asked for three client-controlled design choices on
// every landing page: the Bangla font, the order-button style and
// the order-button animation. They are stored together on the page
// record as `design: { font, buttonStyle, buttonAnimation }`
// (saas_pages.design jsonb) and sanitised through the whitelists
// below, so arbitrary client input can never reach the storefront
// as a font family, class name or CSS value.
//
// Phase 29: the same jsonb also carries design.pageSettings (the
// সেটিংস screen's product/checkout-form settings, lib/
// page-settings.js) — cleanPageDesign preserves + sanitises it so
// saving fonts/buttons/theme can never wipe page settings. It is
// only present when the page actually has settings, keeping older
// records byte-identical in shape.
import { cleanPageSettings } from './page-settings.js';

export const PAGE_FONTS = [
  {
    id: 'hind-siliguri',
    name: 'Hind Siliguri',
    label: 'Hind Siliguri (ডিফল্ট)',
    family: "'Hind Siliguri', system-ui, sans-serif",
    googleFamily: 'Hind+Siliguri:wght@400;500;600;700',
  },
  {
    id: 'noto-sans-bengali',
    name: 'Noto Sans Bengali',
    label: 'Noto Sans Bengali',
    family: "'Noto Sans Bengali', system-ui, sans-serif",
    googleFamily: 'Noto+Sans+Bengali:wght@400;500;600;700;800',
  },
  {
    id: 'baloo-da-2',
    name: 'Baloo Da 2',
    label: 'Baloo Da 2',
    family: "'Baloo Da 2', 'Hind Siliguri', system-ui, sans-serif",
    googleFamily: 'Baloo+Da+2:wght@400;500;600;700;800',
  },
  {
    id: 'galada',
    name: 'Galada',
    label: 'Galada',
    family: "'Galada', 'Hind Siliguri', system-ui, sans-serif",
    googleFamily: 'Galada',
  },
  {
    id: 'tiro-bangla',
    name: 'Tiro Bangla',
    label: 'Tiro Bangla',
    family: "'Tiro Bangla', 'Hind Siliguri', serif",
    googleFamily: 'Tiro+Bangla:ital@0;1',
  },
];

export const BUTTON_STYLES = [
  { id: 'classic', label: 'ক্লাসিক পিল', description: 'গোল পিল আকৃতি ও নরম গ্রেডিয়েন্ট' },
  { id: 'solid', label: 'সলিড প্রিমিয়াম', description: 'আধুনিক আয়তাকার, গভীর সলিড রঙ' },
  { id: 'outline', label: 'আউটলাইন গ্লাস', description: 'স্বচ্ছ গ্লাস ব্যাকগ্রাউন্ড ও স্পষ্ট বর্ডার' },
];

export const BUTTON_ANIMATIONS = [
  { id: 'shine', label: 'শাইন সুইপ', description: 'মাঝে মাঝে আলোর ঝলক বাটনের উপর দিয়ে যাবে' },
  { id: 'pulse', label: 'সফট পালস', description: 'হালকা স্কেল ও রিং পালস' },
  { id: 'gradient', label: 'গ্রেডিয়েন্ট ফ্লো', description: 'বাটনের গ্রেডিয়েন্ট ধীরে ধীরে নড়বে' },
  { id: 'none', label: 'অ্যানিমেশন নেই', description: 'সম্পূর্ণ স্থির বাটন' },
];

export const DEFAULT_PAGE_WIDTH = 1240;
export const MIN_PAGE_WIDTH = 720;
export const MAX_PAGE_WIDTH = 1600;

export function cleanPageWidth(value) {
  const width = Number(value);
  return Number.isFinite(width)
    ? Math.min(MAX_PAGE_WIDTH, Math.max(MIN_PAGE_WIDTH, Math.round(width)))
    : DEFAULT_PAGE_WIDTH;
}

export const DEFAULT_PAGE_DESIGN = {
  font: 'hind-siliguri',
  buttonStyle: 'classic',
  buttonAnimation: 'shine',
  // Phase 25: whole-page theme colour for design sections
  // ('' = each design's own original colour, hubhu).
  themeColor: '',
  // Phase 33: desktop landing-page width. Existing pages have no
  // stored value and therefore receive the owner's 1240px default;
  // mobile always uses the full viewport width.
  pageWidth: DEFAULT_PAGE_WIDTH,
};

const FONT_IDS = new Set(PAGE_FONTS.map((f) => f.id));
const STYLE_IDS = new Set(BUTTON_STYLES.map((s) => s.id));
const ANIMATION_IDS = new Set(BUTTON_ANIMATIONS.map((a) => a.id));

// Sanitise any stored/submitted value into a complete, safe design.
// Unknown values fall back to the defaults instead of being stored.
export function cleanPageDesign(input) {
  const d = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  return {
    font: FONT_IDS.has(d.font) ? d.font : DEFAULT_PAGE_DESIGN.font,
    buttonStyle: STYLE_IDS.has(d.buttonStyle)
      ? d.buttonStyle
      : DEFAULT_PAGE_DESIGN.buttonStyle,
    buttonAnimation: ANIMATION_IDS.has(d.buttonAnimation)
      ? d.buttonAnimation
      : DEFAULT_PAGE_DESIGN.buttonAnimation,
    themeColor: typeof d.themeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(d.themeColor.trim())
      ? d.themeColor.trim().toLowerCase() : '',
    pageWidth: cleanPageWidth(d.pageWidth),
    ...(d.pageSettings && typeof d.pageSettings === 'object' && !Array.isArray(d.pageSettings)
      ? { pageSettings: cleanPageSettings(d.pageSettings) }
      : {}),
  };
}

// Effective design for a page record (older pages have no design).
export function getPageDesign(page) {
  return cleanPageDesign(page?.design);
}

export function getPageFont(pageOrDesign) {
  const design = pageOrDesign && ('font' in pageOrDesign || 'buttonStyle' in pageOrDesign)
    ? cleanPageDesign(pageOrDesign)
    : getPageDesign(pageOrDesign);
  return PAGE_FONTS.find((f) => f.id === design.font) || PAGE_FONTS[0];
}

export function googleFontsHref(fonts = PAGE_FONTS) {
  const families = fonts.map((f) => `family=${f.googleFamily}`).join('&');
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}
