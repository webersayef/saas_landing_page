// Phase 11 — imported templates (Salat Hijab + Watch), new section
// types, section upgrades and theme resolution. Pure-module tests:
// catalogue/defaults, template stacks in the DESIGN-SPEC order,
// product price/image binding, sanitize round-trips, themes.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { SECTIONS, SECTION_TYPES, TEMPLATES, getTemplate, getTheme, buildSections } =
  await import('../lib/templates.js');
const { isKnownSectionType, newSection, sanitizeSections, visibleSections } =
  await import('../lib/page-sections.js');

const product = {
  name: 'সালাত হিজাব', subtitle: 'নরম কটন ফ্যাব্রিক', price: 2050, regularPrice: 2400,
  imageUrl: 'https://x/main.jpg', images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg'],
};
const types = (list) => list.map((s) => s.type);

test('section catalogue includes the four new types', () => {
  for (const t of ['problemSolution', 'ctaBanner', 'contact', 'colorOptions']) {
    assert.ok(SECTION_TYPES.includes(t), t);
    assert.ok(isKnownSectionType(t), t);
    const s = newSection(t, product);
    assert.equal(s.type, t);
    assert.ok(s.data && typeof s.data === 'object');
  }
  // 8 original + 4 new (+ codeBox in Phase 18)
  assert.equal(SECTION_TYPES.length, 14); // + design (Phase 25)
});

test('new section defaults carry the spec fields', () => {
  const ps = SECTIONS.problemSolution.defaults();
  assert.ok(ps.problemTitle && Array.isArray(ps.problems) && ps.problems.length === 3);
  assert.ok(ps.solutionTitle && Array.isArray(ps.solutions) && ps.solutions.length === 3);
  const cb = SECTIONS.ctaBanner.defaults();
  assert.equal(cb.headline, '');
  assert.ok(cb.ctaText);
  const ct = SECTIONS.contact.defaults();
  assert.ok(ct.title && ct.whatsappText && ct.callText);
  const co = SECTIONS.colorOptions.defaults();
  assert.ok(co.title);
});

test('upgrades: hero badge, benefits/gallery modes, offer countdown fields', () => {
  assert.equal(SECTIONS.hero.defaults(product).badgeText, '');
  assert.equal(SECTIONS.benefits.defaults().mode, 'checklist');
  assert.equal(SECTIONS.gallery.defaults(product).mode, 'grid');
  const offer = SECTIONS.offer.defaults(product);
  assert.equal(offer.countdownHours, 0);
  assert.equal(offer.countdownLabel, '');
  assert.equal(offer.freeDeliveryText, '');
  // Existing bindings unchanged: offer price comes from the product.
  assert.equal(offer.price, 2050);
  assert.equal(offer.oldPrice, 2400);
});

test('salat-hijab stack matches the DESIGN-SPEC order', () => {
  const t = getTemplate('salat-hijab');
  assert.equal(t.theme, 'salat');
  assert.deepEqual(types(buildSections('salat-hijab', product)), [
    'hero', 'gallery', 'benefits', 'problemSolution', 'ctaBanner',
    'offer', 'benefits', 'contact', 'orderForm',
  ]);
});

test('watch stack matches the DESIGN-SPEC order', () => {
  const t = getTemplate('watch');
  assert.equal(t.theme, 'watch');
  assert.deepEqual(types(buildSections('watch', product)), [
    'hero', 'benefits', 'ctaBanner', 'benefits', 'ctaBanner',
    'colorOptions', 'offer', 'ctaBanner', 'orderForm', 'contact',
  ]);
});

test('salat template binds badge, prices and gallery from the product', () => {
  const secs = buildSections('salat-hijab', product);
  const hero = secs[0].data;
  assert.equal(hero.badgeText, 'Premium Quality');
  assert.ok(hero.headline.includes('সালাত হিজাব'));
  assert.equal(hero.imageUrl, 'https://x/main.jpg');
  const gallery = secs[1].data;
  assert.equal(gallery.mode, 'carousel');
  assert.deepEqual(gallery.images, product.images);
  const trust = secs[2].data;
  assert.equal(trust.mode, 'trust');
  assert.equal(trust.items.length, 4);
  const offer = secs[5].data;
  // Prices are the PRODUCT's — never the source page's hand-written
  // (and self-contradictory) numbers.
  assert.equal(offer.price, 2050);
  assert.equal(offer.oldPrice, 2400);
  assert.equal(offer.countdownHours, 0);
  assert.equal(offer.endsAtMidnight, false);
  const why = secs[6].data;
  assert.equal(why.mode, 'checklist');
  assert.equal(why.items.length, 6);
});

test('watch template binds countdown, colour showcase and prices', () => {
  const watch = { ...product, name: 'প্রিমিয়াম ঘড়ি', price: 999, regularPrice: 1200 };
  const secs = buildSections('watch', watch);
  assert.equal(secs[0].data.badgeText, 'আপনার স্টাইলের সেরা পছন্দ'); // Phase 17: no emoji
  assert.equal(secs[1].data.mode, 'icons');
  assert.equal(secs[1].data.items.length, 5);
  assert.equal(secs[3].data.mode, 'checklist');
  assert.equal(secs[5].type, 'colorOptions');
  const offer = secs[6].data;
  assert.equal(offer.price, 999);
  assert.equal(offer.oldPrice, 1200);
  assert.ok(offer.countdownHours > 0, 'rolling countdown is on');
  assert.equal(offer.countdownLabel, 'অফারটি শেষ হতে বাকি:');
  assert.ok(offer.freeDeliveryText.includes('ফ্রি'));
  // Three CTA banners — the template's signature pattern.
  assert.equal(secs.filter((s) => s.type === 'ctaBanner').length, 3);
  assert.ok(secs[7].data.headline.length > 0, 'closing banner carries the pitch');
});

test('theme resolution: salat / watch / default / unknown', () => {
  const salat = getTheme('salat-hijab');
  assert.equal(salat.primary, '#f17909');
  assert.equal(salat.accent, '#ff2020');
  assert.equal(salat.themed, true);
  assert.equal(salat.stickyOrder, true);
  assert.equal(salat.copyrightFooter, true);
  const watch = getTheme('watch');
  assert.equal(watch.primary, '#ec592d');
  assert.equal(watch.gold, '#ecc02d');
  assert.equal(watch.themed, true);
  const classic = getTheme('classic-sales');
  assert.equal(classic.themed, false);
  assert.equal(classic.stickyOrder, false);
  assert.deepEqual(getTheme('no-such-template'), classic);
  assert.deepEqual(getTheme(undefined), classic);
});

test('sanitize keeps the new sections and their fields intact', () => {
  for (const id of ['salat-hijab', 'watch']) {
    const built = buildSections(id, product);
    const round = sanitizeSections(JSON.parse(JSON.stringify(built)));
    assert.deepEqual(round, built, id);
    assert.deepEqual(types(visibleSections(round)), types(built), id);
  }
  // Hand-written stored data with the new fields survives too.
  const stored = [
    { type: 'problemSolution', data: { problemTitle: 'P', problems: ['a'], solutionTitle: 'S', solutions: ['b'] } },
    { type: 'hero', data: { badgeText: 'Premium Quality', headline: 'H' } },
    { type: 'offer', data: { countdownHours: 2.5, countdownLabel: 'বাকি:' } },
    { type: 'colorOptions', data: { title: 'কালার' } },
  ];
  assert.deepEqual(sanitizeSections(stored), stored);
});

test('older templates build exactly as before', () => {
  assert.deepEqual(types(buildSections('classic-sales', product)),
    ['hero', 'offer', 'benefits', 'gallery', 'reviews', 'orderForm']);
  assert.deepEqual(types(buildSections('story-style', product)),
    ['hero', 'benefits', 'howToUse', 'gallery', 'reviews', 'faq', 'orderForm']);
  assert.deepEqual(types(buildSections('quick-order', product)),
    ['hero', 'offer', 'orderForm', 'faq']);
  assert.equal(TEMPLATES.length, 11); // 5 old (hidden) + 6 owner (Phase 25)
  assert.equal(getTemplate('salat-hijab').isNew, true);
  assert.equal(getTemplate('watch').isNew, true);
});
