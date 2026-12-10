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
    imageUrl: svg('#fff4e5', '#f17909', 'HIJAB', 'Black'),
    images: [
      svg('#fff4e5', '#f17909', 'HIJAB', 'Black'),
      svg('#ffe4e4', '#b91c1c', 'HIJAB', 'Ghee Color'),
      svg('#f3f4f6', '#374151', 'HIJAB', 'White'),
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
    imageUrl: svg('#201410', '#ecc02d', 'WATCH', 'Silver'),
    images: [
      svg('#201410', '#ecc02d', 'WATCH', 'Silver'),
      svg('#111111', '#ec592d', 'WATCH', 'Black'),
      svg('#3a2a12', '#ecc02d', 'WATCH', 'Gold'),
      svg('#4a2f1d', '#f5deb3', 'WATCH', 'Brown Leather'),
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

const BY_TEMPLATE = {
  'salat-hijab': SALAT,
  watch: WATCH,
};

// The demo bundle for a template id (generic demo for the older
// templates). Always returns fresh copies — callers may not mutate
// the shared objects.
export function getPreviewData(templateId) {
  const src = BY_TEMPLATE[templateId] || GENERIC;
  return JSON.parse(JSON.stringify(src));
}
