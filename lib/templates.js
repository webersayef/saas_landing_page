// Section library + template library — data-driven.
// A page stores sections as [{ type, data }]; the public renderer maps
// each type to a component. Templates are just preset section lists.
//
// Phase 11: two importable templates ported from the owner's live
// landing pages (lp.webersayaf.com/salat-hijab + /watch — see
// ~/workspace/research_notes/saas-templates/DESIGN-SPEC.md). They
// share one section library with the older templates but carry their
// own colour themes (THEMES below), four new section types
// (problemSolution, ctaBanner, contact, colorOptions) and upgrades to
// hero (badge), benefits (display modes), gallery (carousel mode)
// and offer (real ticking countdown). In these templates ALL prices
// and images bind from the attached product — the source pages had
// hand-written prices that contradicted their own checkout; the
// bindings here make that impossible.

import { stripRichText } from './rich-text.js';
import { DESIGN_TEMPLATES, newDesignSection } from './design-library.js';

export const SECTIONS = {
  // Phase 25: owner's pre-built design sections (section library +
  // 6 landing pages). Data: { designId, fields, color }.
  design: {
    name: 'ডিজাইন সেকশন',
    defaults: () => ({ designId: 'header-1', fields: {}, color: '' }),
  },
  hero: {
    name: 'হিরো',
    defaults: (p) => ({
      // Phase 11: optional pill badge above the headline (the two
      // imported templates use it; empty = no badge, as before).
      badgeText: '',
      headline: p?.name ? `${p.name} — সেরা অফারে আজই অর্ডার করুন` : 'আপনার প্রোডাক্টের হেডলাইন',
      subtext: 'ক্যাশ অন ডেলিভারি সারা দেশে',
      imageUrl: p?.imageUrl || '',
      ctaText: 'এখনই অর্ডার করুন',
    }),
  },
  offer: {
    name: 'অফার / কাউন্টডাউন',
    defaults: (p) => ({
      text: 'সীমিত সময়ের অফার!',
      price: p?.price || 0,
      // Phase 9: a real regular price beats the made-up markup.
      oldPrice: p?.regularPrice > p?.price
        ? p.regularPrice
        : (p?.price ? Math.round(p.price * 1.4) : 0),
      endsAtMidnight: true,
      // Phase 11: real ticking countdown. countdownHours > 0 = a
      // rolling HH:MM:SS timer (the Watch template); endsAtMidnight
      // counts down to tonight's midnight. Both off = no timer.
      countdownHours: 0,
      countdownLabel: '',
      // Shown as a banner ONLY when the page's free-delivery rule is
      // actually enabled (Phase 10 delivery config) — never as
      // free-floating copy (the source Watch page advertised free
      // delivery its checkout didn't honour).
      freeDeliveryText: '',
    }),
  },
  benefits: {
    name: 'সুবিধা / বৈশিষ্ট্য',
    defaults: () => ({
      title: 'কেন এই প্রোডাক্টটি নেবেন?',
      // Phase 11 display modes: 'checklist' (check list — the original
      // look), 'icons' (icon rows), 'trust' (4-up trust boxes).
      mode: 'checklist',
      items: ['প্রিমিয়াম কোয়ালিটি', 'সহজে ব্যবহারযোগ্য', 'দ্রুত ডেলিভারি', 'মানিব্যাক গ্যারান্টি'],
    }),
  },
  gallery: {
    name: 'গ্যালারি',
    defaults: (p) => ({
      title: 'প্রোডাক্টের ছবি',
      // Phase 11: 'grid' (original) or 'carousel' (one square image
      // at a time with arrows/dots — both imported templates).
      mode: 'grid',
      // Phase 9: the product's whole gallery, not just the main image.
      images: Array.isArray(p?.images) && p.images.length
        ? [...p.images]
        : (p?.imageUrl ? [p.imageUrl] : []),
    }),
  },
  howToUse: {
    name: 'ব্যবহারবিধি',
    defaults: () => ({
      title: 'কীভাবে ব্যবহার করবেন',
      steps: ['প্রথম ধাপ: প্রোডাক্টটি হাতে নিন', 'দ্বিতীয় ধাপ: নির্দেশনা অনুযায়ী ব্যবহার করুন', 'তৃতীয় ধাপ: ফলাফল উপভোগ করুন'],
    }),
  },
  reviews: {
    name: 'কাস্টমার রিভিউ',
    defaults: () => ({
      title: 'ক্রেতাদের মতামত',
      items: [
        { name: 'সন্তুষ্ট ক্রেতা', text: 'খুবই ভালো প্রোডাক্ট, ডেলিভারিও দ্রুত পেয়েছি।' },
        { name: 'নিয়মিত ক্রেতা', text: 'কোয়ালিটি নিয়ে আমি পুরোপুরি সন্তুষ্ট।' },
      ],
    }),
  },
  faq: {
    name: 'সাধারণ জিজ্ঞাসা',
    defaults: () => ({
      title: 'সাধারণ জিজ্ঞাসা',
      items: [
        { q: 'ডেলিভারি পেতে কতদিন লাগবে?', a: 'সারা দেশে ২-৪ কর্মদিবস।' },
        { q: 'পেমেন্ট কীভাবে করবো?', a: 'ক্যাশ অন ডেলিভারি — প্রোডাক্ট হাতে পেয়ে টাকা দিন।' },
      ],
    }),
  },
  // Phase 11 — the four new section types (DESIGN-SPEC §3).
  problemSolution: {
    name: 'সমস্যা ও সমাধান',
    defaults: () => ({
      problemTitle: 'আপনার সমস্যা',
      problems: ['সমস্যা এক', 'সমস্যা দুই', 'সমস্যা তিন'],
      solutionTitle: 'আমাদের সমাধান',
      solutions: ['সমাধান এক', 'সমাধান দুই', 'সমাধান তিন'],
    }),
  },
  ctaBanner: {
    name: 'CTA ব্যানার (অর্ডার বাটন)',
    defaults: () => ({
      headline: '',
      ctaText: 'অর্ডার করুন',
    }),
  },
  contact: {
    name: 'যোগাযোগ (WhatsApp / কল)',
    defaults: () => ({
      title: 'যেকোনো প্রয়োজনে যোগাযোগ করুন:',
      whatsappText: 'WhatsApp-এ মেসেজ করুন',
      callText: 'সরাসরি ফোন করুন',
    }),
  },
  colorOptions: {
    name: 'কালার অপশন শোকেস',
    defaults: () => ({
      title: 'উপলব্ধ কালার',
    }),
  },
  // Phase 18: owner's own HTML/CSS/JS pasted in one box, rendered
  // in a sandboxed iframe (lib/code-box.js). Not in any template —
  // added from the editor's section picker.
  codeBox: {
    name: 'কাস্টম কোড বক্স (HTML/CSS/JS)',
    defaults: () => ({
      title: '',
      code: '<div style="text-align:center;padding:24px 16px">\n  <h2>আপনার নিজের ডিজাইন এখানে</h2>\n  <p>HTML, CSS আর JS — তিনটাই একসাথে এই বক্সে পেস্ট করুন।</p>\n</div>',
      html: '',
      css: '',
      js: '',
      height: 0,
    }),
  },
  orderForm: {
    name: 'অর্ডার ফর্ম',
    defaults: () => ({ title: 'অর্ডার করতে ফর্মটি পূরণ করুন', buttonText: 'অর্ডার কনফার্ম করুন' }),
  },
};

export const SECTION_TYPES = Object.keys(SECTIONS);

/* ---------------- Phase 11: per-template themes ---------------- */
// Colour tokens for the public page chrome. A template names a
// theme; pages built on the older templates resolve to the default
// (platform) theme, which leaves their rendering untouched.
export const DEFAULT_THEME = {
  id: 'default',
  themed: false,
  primary: '#6d28d9',
  accent: '#b91c1c',
  price: '#1f2430',
  soft: '#fef3c7',
  problemBg: '#ffe4e4',
  solutionBg: '#caffd1',
  gold: '#ecc02d',
  stickyOrder: false,
  copyrightFooter: false,
};

export const THEMES = {
  salat: {
    id: 'salat',
    themed: true,
    primary: '#f17909',
    accent: '#ff2020',
    price: '#ff2020',
    soft: '#fff4e5',
    problemBg: '#ffe4e4',
    solutionBg: '#caffd1',
    gold: '#ecc02d',
    // Phase 16: whole-page tokens (source: white page, black text,
    // orange CTA, red price, green trust accents).
    bg: '#fffaf4',
    ink: '#1c1410',
    muted: '#6f5b4d',
    card: '#ffffff',
    cardBorder: '#f3e2d3',
    heading: '#201410',
    stickyOrder: true,
    copyrightFooter: true,
  },
  watch: {
    id: 'watch',
    themed: true,
    primary: '#ec592d',
    accent: '#201410',
    price: '#ecc02d',
    soft: '#241a12',
    problemBg: '#ffe4e4',
    solutionBg: '#caffd1',
    gold: '#ecc02d',
    // Phase 16: black-premium whole page (owner's direction):
    // near-black warm background, ivory text, gold accents,
    // orange CTA (#ec592d / #f16334 from the source CSS).
    bg: '#0d0906',
    ink: '#f3ead9',
    muted: '#b8a88f',
    card: '#1d150e',
    cardBorder: '#3a2a18',
    heading: '#fff8ec',
    stickyOrder: true,
    copyrightFooter: true,
  },
};

// The theme a page renders with, resolved from its template id.
// Unknown / legacy template ids get the default theme.
export function getTheme(templateId) {
  const t = TEMPLATES.find((x) => x.id === templateId);
  const theme = t && t.theme ? THEMES[t.theme] : null;
  return theme ? { ...DEFAULT_THEME, ...theme } : { ...DEFAULT_THEME };
}

/* ---------------- Templates ---------------- */
// A template's `sections` entries are either a plain type string
// (section defaults, product-bound) or { type, data } where data is
// a partial object — or a function(product) returning one — merged
// OVER the section defaults. Prices/images always come from the
// section defaults (i.e. the product), never from template copy.

export const TEMPLATES = [
  {
    id: 'classic-sales',
    hiddenFromPicker: true,
    name: 'ক্লাসিক সেলস',
    description: 'সব ধরনের প্রোডাক্টের জন্য পরীক্ষিত সেলস লেআউট।',
    sections: ['hero', 'offer', 'benefits', 'gallery', 'reviews', 'orderForm'],
  },
  {
    id: 'story-style',
    hiddenFromPicker: true,
    name: 'স্টোরি স্টাইল',
    description: 'ব্যবহারবিধি আর গল্প দিয়ে বোঝানো পেজ — স্কিনকেয়ার/হেলথ প্রোডাক্টে ভালো কাজ করে।',
    sections: ['hero', 'benefits', 'howToUse', 'gallery', 'reviews', 'faq', 'orderForm'],
  },
  {
    id: 'quick-order',
    hiddenFromPicker: true,
    name: 'কুইক অর্ডার',
    description: 'ছোট, দ্রুত — অফার আর অর্ডার ফর্ম সামনে রেখে তৈরি।',
    sections: ['hero', 'offer', 'orderForm', 'faq'],
  },
  {
    // DESIGN-SPEC §1: hero(badge) → gallery(carousel) →
    // benefits(trust-row) → problemSolution → ctaBanner →
    // offer(price-block) → benefits(checklist) → contact → orderForm
    id: 'salat-hijab',
    hiddenFromPicker: true,
    name: 'সালাত হিজাব (অরেঞ্জ থিম)',
    description: 'হিজাব/পোশাকের জন্য — সমস্যা→সমাধান ব্লক, ক্যারোসেল গ্যালারি আর ট্রাস্ট ব্যাজসহ উষ্ণ অরেঞ্জ থিম।',
    theme: 'salat',
    isNew: true,
    sections: [
      {
        type: 'hero',
        data: (p) => ({
          badgeText: 'Premium Quality',
          headline: p?.name ? `প্রিমিয়াম ${p.name} কালেকশন` : 'প্রিমিয়াম সালাত হিজাব কালেকশন',
          subtext: stripRichText(p?.subtitle) || 'নরম ও আরামদায়ক কটন ফ্যাব্রিকে তৈরি — নামাজের সময় পূর্ণ কভারেজ আর স্বস্তি, বারবার ঠিক করার ঝামেলা ছাড়াই।',
          ctaText: 'অর্ডার করুন',
        }),
      },
      { type: 'gallery', data: { title: '', mode: 'carousel' } },
      {
        type: 'benefits',
        data: {
          title: '',
          mode: 'trust',
          items: ['উন্নত মানের ফেব্রিক', 'দ্রুত ও নিরাপদ ডেলিভারি', 'সহজ অর্ডার প্রক্রিয়া', 'ক্যাশ অন ডেলিভারি'],
        },
      },
      {
        type: 'problemSolution',
        data: {
          problemTitle: 'আপনার সমস্যা',
          problems: [
            'নামাজের সময় বারবার হিজাব ঠিক করতে হয়',
            'ঠিকমতো কভারেজ পাওয়া যায় না',
            'গরমে অস্বস্তি আর কষ্ট হয়',
          ],
          solutionTitle: 'আমাদের সমাধান',
          solutions: [
            'নরম ও আরামদায়ক কটন ফ্যাব্রিক',
            'সম্পূর্ণ ফুল কভারেজ ডিজাইন',
            'নিখুঁত ফিনিশিং ও মজবুত সেলাই',
          ],
        },
      },
      { type: 'ctaBanner', data: { ctaText: 'অর্ডার করুন' } },
      {
        type: 'offer',
        data: { text: 'আজকের অফার মূল্য', endsAtMidnight: false, countdownHours: 0 },
      },
      {
        type: 'benefits',
        data: {
          title: 'কেন আমাদের সালাত হিজাবই সেরা?',
          mode: 'checklist',
          items: [
            'সম্পূর্ণ কভারেজ — নামাজের জন্য উপযোগী',
            'খাঁটি নরম কটন ফ্যাব্রিক',
            'গরমেও আরাম ও স্বস্তি',
            'মজবুত ও নিখুঁত সেলাই',
            'সহজে রং ওঠে না',
            'মার্জিত ও সুন্দর ডিজাইন',
          ],
        },
      },
      { type: 'contact', data: {} },
      {
        type: 'orderForm',
        data: { title: 'অর্ডার করতে নিচের ফর্মটি সঠিক ভাবে পুরন করুন।', buttonText: 'অর্ডার কনফার্ম করুন' },
      },
    ],
  },
  {
    // DESIGN-SPEC §2: hero(pill) → benefits(icon-list) → ctaBanner →
    // benefits(checklist) → ctaBanner → colorOptions →
    // offer(countdown) → ctaBanner(closing) → orderForm → contact
    id: 'watch',
    hiddenFromPicker: true,
    name: 'প্রিমিয়াম ঘড়ি (ব্ল্যাক-গোল্ড থিম)',
    description: 'ঘড়ি/গ্যাজেটের জন্য — কালার শোকেস, লাইভ কাউন্টডাউন আর বারবার CTAসহ কালো-সোনালি প্রিমিয়াম থিম।',
    theme: 'watch',
    isNew: true,
    sections: [
      {
        type: 'hero',
        data: (p) => ({
          badgeText: 'আপনার স্টাইলের সেরা পছন্দ',
          headline: stripRichText(p?.subtitle) || p?.name || 'দৈনন্দিন ব্যবহারের জন্য টেকসই ডিজাইন — অফিস, ব্যবসা, পার্টি কিংবা উপহার, সব ক্ষেত্রেই মানানসই স্টাইলিশ ঘড়ি।',
          subtext: '',
          ctaText: 'অর্ডার করতে চাই',
        }),
      },
      {
        type: 'benefits',
        data: {
          title: 'এই প্রোডাক্টটির বৈশিষ্ট্য',
          mode: 'icons',
          items: [
            'Premium Build Quality',
            'Accurate Time Performance',
            'Japanese Quartz Movement',
            'Elegant & Stylish Design',
            'Perfect for Gifting',
          ],
        },
      },
      { type: 'ctaBanner', data: { ctaText: 'অর্ডার করতে চাই' } },
      {
        type: 'benefits',
        data: {
          title: 'আমাদের থেকেই কেন নিবেন?',
          mode: 'checklist',
          items: [
            'প্রতিটি প্রোডাক্ট কোয়ালিটি চেক করে পাঠানো হয়',
            'নিখুঁত ফিনিশিং ও প্রিমিয়াম লুক',
            'সারা দেশে হোম ডেলিভারি',
            'ক্যাশ অন ডেলিভারি সুবিধা',
            'ক্রেতার সন্তুষ্টিই আমাদের অঙ্গীকার',
          ],
        },
      },
      { type: 'ctaBanner', data: { ctaText: 'অর্ডার করতে চাই' } },
      { type: 'colorOptions', data: { title: 'উপলব্ধ কালার' } },
      {
        type: 'offer',
        data: {
          text: 'সীমিত সময়ের অফার মূল্য চলছে!',
          endsAtMidnight: false,
          countdownHours: 2.5,
          countdownLabel: 'অফারটি শেষ হতে বাকি:',
          freeDeliveryText: 'হোম ডেলিভারি চার্জ সম্পূর্ণ ফ্রি!',
        },
      },
      {
        type: 'ctaBanner',
        data: {
          headline: 'স্টাইলের সাথে আপস নয় — প্রিমিয়াম লুক আর নির্ভরযোগ্য পারফরম্যান্স একসাথে। আজই অর্ডার করুন!',
          ctaText: 'অর্ডার করতে চাই',
        },
      },
      {
        type: 'orderForm',
        data: { title: 'অর্ডার করতে সঠিক তথ্য দিয়ে নিচের ফর্মটি পুরন করুন', buttonText: 'অর্ডার কনফার্ম করুন' },
      },
      { type: 'contact', data: {} },
    ],
  },
  // Phase 25: owner's six pre-built landing pages — these REPLACE
  // the older templates in the picker (old ones stay renderable
  // for existing pages, hiddenFromPicker above).
  ...DESIGN_TEMPLATES.map((t, i) => ({
    id: t.id,
    name: `ল্যান্ডিং পেজ ${['১','২','৩','৪','৫','৬'][i]}`,
    isNew: true,
    designTemplate: true,
    accent: t.accent,
    sections: t.sections.map((designId) => ({ type: 'design', data: { designId } })),
  })),
];

export function getTemplate(id) {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
}

// Phase 37: a pre-built design template carries its own accent —
// the page theme AND the checkout theme start in that colour, so
// the template preview and the imported page match (owner: our
// checkout in the preview must follow the landing page's theme).
// Returns a design object for cleanPageDesign, or null for the
// older templates (their rendering stays untouched).
export function templateDesignDefaults(templateId) {
  const t = TEMPLATES.find((x) => x.id === templateId);
  if (!t?.designTemplate || !t.accent) return null;
  return {
    themeColor: t.accent,
    pageSettings: { checkoutStyle: { themeColor: t.accent } },
  };
}

// Build the stored section list for a new page from a template + product.
export function buildSections(templateId, product) {
  const t = getTemplate(templateId);
  const p = product || null;
  return t.sections.map((entry) => {
    if (typeof entry === 'string') {
      return { type: entry, data: SECTIONS[entry].defaults(p) };
    }
    if (entry.type === 'design') {
      return newDesignSection(entry.data.designId, p)
        || { type: 'design', data: SECTIONS.design.defaults(p) };
    }
    const base = SECTIONS[entry.type].defaults(p);
    const extra = typeof entry.data === 'function' ? entry.data(p) : (entry.data || {});
    return { type: entry.type, data: { ...base, ...extra } };
  });
}

export function slugify(text) {
  const base = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'shop';
}

// Make a globally unique slug (append -2, -3, ... when taken).
export async function uniqueSlug(base, exists) {
  const root = slugify(base);
  if (!(await exists(root))) return root;
  for (let i = 2; i < 1000; i++) {
    const cand = `${root}-${i}`;
    if (!(await exists(cand))) return cand;
  }
  return `${root}-${Date.now()}`;
}
