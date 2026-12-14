// Phase 25 — owner's 6 pre-built landing pages + 48-design section
// library: import, editable fields, theme recolour, picker rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TEMPLATES, buildSections } from '../lib/templates.js';
import {
  DESIGN_CATEGORIES, DESIGN_TEMPLATES, libraryDesigns, getDesign,
  newDesignSection, sanitizeDesignData,
} from '../lib/design-library.js';
import { renderDesign } from '../lib/design-render.js';
import { sanitizeSections } from '../lib/page-sections.js';
import { cleanPageDesign } from '../lib/page-design.js';
import IMAGES from '../lib/images-data.js';

const product = {
  name: 'টেস্ট প্রোডাক্ট', price: 850, regularPrice: 1400,
  imageUrl: '/img/main.jpg', images: ['/img/1.jpg', '/img/2.jpg'],
};

test('picker shows only the six owner templates, named Landing Page 1-6', () => {
  const picker = TEMPLATES.filter((t) => !t.hiddenFromPicker);
  assert.equal(picker.length, 6);
  assert.deepEqual(picker.map((t) => t.name),
    ['ল্যান্ডিং পেজ ১', 'ল্যান্ডিং পেজ ২', 'ল্যান্ডিং পেজ ৩',
     'ল্যান্ডিং পেজ ৪', 'ল্যান্ডিং পেজ ৫', 'ল্যান্ডিং পেজ ৬']);
  // old templates still build (existing pages must not break)
  assert.ok(buildSections('salat-hijab', product).length > 3);
  assert.ok(buildSections('classic-sales', product).length > 3);
});

test('each owner template imports as 8 editable design sections', () => {
  for (const t of DESIGN_TEMPLATES) {
    const sections = buildSections(t.id, product);
    assert.equal(sections.length, 8, t.id);
    assert.ok(sections.every((s) => s.type === 'design'));
    const cats = sections.map((s) => getDesign(s.data.designId).category);
    assert.deepEqual(cats, ['header', 'countdown', 'slider', 'why',
      'features', 'faq', 'checkout', 'footer'], t.id);
  }
});

test('section library: 8 categories, 6 styles each (header 9) with thumbnails', () => {
  assert.equal(DESIGN_CATEGORIES.length, 8);
  for (const c of DESIGN_CATEGORIES) {
    const list = libraryDesigns(c.id);
    // Phase 25c: owner added new header styles 1/3/5 on top of the 6
    assert.equal(list.length, c.id === 'header' ? 9 : 6, c.id);
    for (const d of list) {
      assert.ok(IMAGES[`section-thumbs/${d.id}.jpg`], d.id);
      assert.ok(d.fields.length >= 2, `${d.id} editable fields`);
    }
  }
  for (const t of DESIGN_TEMPLATES) {
    assert.ok(IMAGES[`template-thumbs/${t.id}.jpg`], t.id);
  }
});

test('product binding: images and prices fill from product', () => {
  const sec = newDesignSection('header-1', product);
  const design = getDesign('header-1');
  const imgField = design.fields.find((f) => f.kind === 'image');
  assert.ok(product.images.includes(sec.data.fields[imgField.key]));
  const priceVals = design.fields
    .filter((f) => /৳/.test(f.default))
    .map((f) => sec.data.fields[f.key]);
  assert.ok(priceVals.some((v) => v.includes('৮৫০')), priceVals.join(','));
});

test('render: fields substituted+escaped, theme token in css, uid scoped', () => {
  const sec = newDesignSection('countdown-1', null);
  const r = renderDesign(sec.data, 's3');
  assert.ok(!r.html.includes('{{f'), 'no placeholders left');
  assert.ok(r.html.includes('ws-c1-s3'));
  assert.ok(r.js.includes('ws-c1-s3') || r.js.includes('-s3'));
  assert.ok(r.css.includes('var(--ws-theme'));
  const evil = renderDesign(
    { designId: 'header-1', fields: { f1: '<script>alert(1)</script>' } }, 's0');
  assert.ok(!evil.html.includes('<script>alert'));
});

test('sanitize: unknown design dropped, colour hex-only, fields capped', () => {
  assert.equal(sanitizeDesignData({ designId: 'nope' }), null);
  const ok = sanitizeDesignData({
    designId: 'faq-2', color: 'red;}</style>', fields: { f1: 'x'.repeat(5000) },
  });
  assert.equal(ok.color, '');
  assert.ok(ok.fields.f1.length <= 2000);
  const sections = sanitizeSections([
    { type: 'design', data: { designId: 'header-3', fields: {} } },
    { type: 'design', data: { designId: 'ghost' } },
    { type: 'hero', data: {} },
  ]);
  assert.equal(sections.length, 2);
});

test('theme colour sanitised in page design', () => {
  assert.equal(cleanPageDesign({ themeColor: '#DB2777' }).themeColor, '#db2777');
  assert.equal(cleanPageDesign({ themeColor: 'red' }).themeColor, '');
  assert.equal(cleanPageDesign({}).themeColor, '');
});

test('packed images: every template photo default resolves via /api/img', () => {
  // Stored field values keep short /template-assets/... paths;
  // renderDesign rewrites them to the packed-image route, and
  // every referenced file must exist in lib/images-data.js.
  for (const t of DESIGN_TEMPLATES) {
    for (const sec of buildSections(t.id, null)) {
      const out = renderDesign(sec.data, 'u1');
      assert.ok(!out.html.includes('"/template-assets/'), t.id);
      for (const m of out.html.matchAll(/\/api\/img\/(template-assets\/[A-Za-z0-9._-]+)/g)) {
        assert.ok(IMAGES[m[1]], m[1]);
      }
    }
  }
  const route = fs.readFileSync('app/api/img/[...path]/route.js', 'utf8');
  assert.ok(route.includes('immutable'), 'packed images must cache immutably');
});
