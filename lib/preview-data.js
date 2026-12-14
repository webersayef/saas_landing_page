// Phase 11: static DEMO data for the template picker previews
// (app/preview/[templateId]). Pure module — no store, no tenant
// data. The demo products are invented for the preview only; the
// prices shown are the demo product's own, exactly like a real
// page binds its attached product. Images are self-contained SVG
// data URIs so a preview renders fully offline, with no external
// requests and nothing orderable behind them.

function svg(bg, fg, label, sub = '') {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='800'>`
    + `<rect width='800' height='800' fill='${bg}'/>`
    + `<circle cx='400' cy='360' r='170' fill='${fg}' opacity='0.25'/>`
    + `<text x='400' y='385' font-size='52' font-weight='bold' fill='${fg}' text-anchor='middle' font-family='sans-serif'>${label}</text>`
    + (sub ? `<text x='400' y='445' font-size='30' fill='${fg}' text-anchor='middle' font-family='sans-serif'>${sub}</text>` : '')
    + `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(s)}`;
}

// Phase 16: tasteful product-shaped placeholders for the two
// imported templates (the old giant text blocks were part of the
// owner's complaint). Drawn watch / hijab silhouettes at 1:1.
function watchArt(dial, ring, strap, label) {
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180;
    const x1 = 400 + 128 * Math.sin(a), y1 = 400 - 128 * Math.cos(a);
    const x2 = 400 + 146 * Math.sin(a), y2 = 400 - 146 * Math.cos(a);
    return `<line x1='${x1.toFixed(1)}' y1='${y1.toFixed(1)}' x2='${x2.toFixed(1)}' y2='${y2.toFixed(1)}' stroke='${ring}' stroke-width='${i % 3 === 0 ? 7 : 3}' stroke-linecap='round'/>`;
  }).join('');
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='800'>`
    + `<defs><radialGradient id='g' cx='50%' cy='38%' r='75%'>`
    + `<stop offset='0%' stop-color='#3a2a18'/><stop offset='55%' stop-color='#201410'/>`
    + `<stop offset='100%' stop-color='#0d0906'/></radialGradient></defs>`
    + `<rect width='800' height='800' fill='url(#g)'/>`
    + `<circle cx='400' cy='400' r='300' fill='${ring}' opacity='0.08'/>`
    + `<rect x='338' y='40' width='124' height='250' rx='26' fill='${strap}'/>`
    + `<rect x='338' y='510' width='124' height='250' rx='26' fill='${strap}'/>`
    + `<circle cx='400' cy='400' r='196' fill='${ring}'/>`
    + `<circle cx='400' cy='400' r='178' fill='${dial}'/>`
    + ticks
    + `<line x1='400' y1='400' x2='400' y2='292' stroke='${ring}' stroke-width='11' stroke-linecap='round'/>`
    + `<line x1='400' y1='400' x2='492' y2='448' stroke='${ring}' stroke-width='8' stroke-linecap='round'/>`
    + `<circle cx='400' cy='400' r='15' fill='${ring}'/>`
    + `<text x='400' y='742' font-size='34' font-weight='bold' fill='${ring}' text-anchor='middle' font-family='sans-serif' letter-spacing='4'>${label}</text>`
    + `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(s)}`;
}

function hijabArt(bg, cloth, shade, label) {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='800'>`
    + `<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'>`
    + `<stop offset='0%' stop-color='${bg}'/><stop offset='100%' stop-color='#ffffff'/></linearGradient></defs>`
    + `<rect width='800' height='800' fill='url(#g)'/>`
    + `<circle cx='400' cy='380' r='290' fill='${cloth}' opacity='0.12'/>`
    + `<path d='M400 110 C 520 110 590 230 590 380 L 640 700 L 160 700 L 210 380 C 210 230 280 110 400 110 Z' fill='${cloth}'/>`
    + `<path d='M400 110 C 520 110 590 230 590 380 L 612 560 C 540 470 470 440 400 440 C 330 440 260 470 188 560 L 210 380 C 210 230 280 110 400 110 Z' fill='${shade}' opacity='0.55'/>`
    + `<ellipse cx='400' cy='330' rx='104' ry='128' fill='#f6d9c3'/>`
    + `<path d='M296 330 C 296 240 340 196 400 196 C 460 196 504 240 504 330 C 504 262 462 228 400 228 C 338 228 296 262 296 330 Z' fill='${shade}'/>`
    + `<text x='400' y='756' font-size='32' font-weight='bold' fill='${shade}' text-anchor='middle' font-family='sans-serif' letter-spacing='3'>${label}</text>`
    + `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(s)}`;
}

const GENERIC = {
  shopName: 'ডেমো শপ',
  contact: { phone: '01000000000', whatsapp: '01000000000' },
  delivery: null,
  product: {
    id: 'preview-product',
    name: 'ডেমো প্রোডাক্ট',
    subtitle: 'সেরা মানের গ্যারান্টি',
    price: 1250,
    regularPrice: 1800,
    imageUrl: svg('#ede9fe', '#6d28d9', 'DEMO', 'Product'),
    images: [svg('#ede9fe', '#6d28d9', 'DEMO', 'Product')],
    variants: [],
    stock: null,
    status: 'active',
  },
};

const SALAT = {
  shopName: 'ডেমো হিজাব শপ',
  contact: { phone: '01000000000', whatsapp: '01000000000' },
  delivery: null,
  product: {
    id: 'preview-hijab',
    name: 'সালাত হিজাব',
    subtitle: 'নরম ও আরামদায়ক কটন ফ্যাব্রিকে তৈরি — নামাজের সময় পূর্ণ কভারেজ আর স্বস্তি।',
    price: 2050,
    regularPrice: 2400,
    imageUrl: hijabArt('#fff4e5', '#2b2320', '#171210', 'BLACK'),
    images: [
      hijabArt('#fff4e5', '#2b2320', '#171210', 'BLACK'),
      hijabArt('#fdf3e3', '#e8d3ae', '#b98d4f', 'GHEE COLOR'),
      hijabArt('#f3f4f6', '#f7f5f0', '#c9c2b4', 'WHITE'),
    ],
    variants: [{
      name: 'কালার',
      options: [
        { label: 'Black', price_delta: 0, sku: '' },
        { label: 'Ghee Color', price_delta: 0, sku: '' },
        { label: 'White', price_delta: 0, sku: '' },
      ],
    }],
    stock: null,
    status: 'active',
  },
};

const WATCH = {
  shopName: 'ডেমো ওয়াচ শপ',
  contact: { phone: '01000000000', whatsapp: '01000000000' },
  // Free delivery ON in the preview so the offer banner the source
  // page promised is shown the honest way — backed by a real rule.
  delivery: {
    inside: 60,
    outside: 120,
    freeDelivery: { enabled: true, type: 'amount', threshold: 1, productIds: [] },
  },
  product: {
    id: 'preview-watch',
    name: 'প্রিমিয়াম স্টাইলিশ ঘড়ি',
    subtitle: 'দৈনন্দিন ব্যবহারের জন্য টেকসই ডিজাইন — অফিস, ব্যবসা, পার্টি কিংবা উপহার, সব ক্ষেত্রেই মানানসই।',
    price: 999,
    regularPrice: 1200,
    imageUrl: watchArt('#14100c', '#d9d9de', '#3a3a40', 'SILVER'),
    images: [
      watchArt('#14100c', '#d9d9de', '#3a3a40', 'SILVER'),
      watchArt('#0a0a0a', '#8a8a92', '#16161a', 'BLACK'),
      watchArt('#1c1308', '#ecc02d', '#6e5320', 'GOLD'),
      watchArt('#201410', '#e8c98a', '#5a3a22', 'BROWN LEATHER'),
    ],
    variants: [{
      name: 'কালার',
      options: [
        { label: 'Silver', price_delta: 0, sku: '' },
        { label: 'Black', price_delta: 0, sku: '' },
        { label: 'Gold', price_delta: 100, sku: '' },
        { label: 'Brown Leather', price_delta: 100, sku: '' },
      ],
    }],
    stock: null,
    status: 'active',
  },
};

// Phase 25b: the six owner templates preview with their own
// matching product photos (packed in lib/images-data.js, served
// via /api/img/template-assets) instead of the
// generic DEMO placeholder, so the picker shows the real design.
function tplBundle(slug) {
  const imgs = [1, 2, 3].map((n) => `/api/img/template-assets/tpl-${slug}-${n}.jpg`);
  const base = JSON.parse(JSON.stringify(GENERIC));
  base.product.imageUrl = imgs[0];
  base.product.images = imgs;
  return base;
}

const BY_TEMPLATE = {
  'salat-hijab': SALAT,
  watch: WATCH,
  'tpl-honey': tplBundle('honey'),
  'tpl-smartwatch': tplBundle('smartwatch'),
  'tpl-attar': tplBundle('attar'),
  'tpl-skincare': tplBundle('skincare'),
  'tpl-ebook': tplBundle('ebook'),
  'tpl-panjabi': tplBundle('panjabi'),
};

// The demo bundle for a template id (generic demo for the older
// templates). Always returns fresh copies — callers may not mutate
// the shared objects.
export function getPreviewData(templateId) {
  const src = BY_TEMPLATE[templateId] || GENERIC;
  return JSON.parse(JSON.stringify(src));
}
