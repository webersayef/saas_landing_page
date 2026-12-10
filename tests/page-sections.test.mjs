import { test } from 'node:test';
import assert from 'node:assert/strict';

const {
  isKnownSectionType, newSection, addSection, removeSection, moveSection,
  toggleSectionHidden, setSectionData, sanitizeSections, visibleSections,
} = await import('../lib/page-sections.js');
const { buildSections } = await import('../lib/templates.js');

const product = { name: 'টেস্ট প্রোডাক্ট', price: 1000, imageUrl: 'https://x/y.jpg' };
const fresh = () => buildSections('classic-sales', product); // hero, offer, benefits, gallery, reviews, orderForm
const types = (list) => list.map((s) => s.type);

test('newSection builds defaults for known types only', () => {
  const hero = newSection('hero', product);
  assert.equal(hero.type, 'hero');
  assert.ok(hero.data.headline.includes('টেস্ট প্রোডাক্ট'));
  assert.equal(newSection('nope'), null);
  assert.ok(isKnownSectionType('faq'));
  assert.ok(!isKnownSectionType('banner'));
});

test('addSection appends with defaults and ignores unknown types', () => {
  const base = fresh();
  const withFaq = addSection(base, 'faq');
  assert.equal(withFaq.length, base.length + 1);
  assert.equal(withFaq[withFaq.length - 1].type, 'faq');
  assert.ok(Array.isArray(withFaq[withFaq.length - 1].data.items));
  assert.equal(base.length, 6); // input not mutated
  assert.deepEqual(types(addSection(base, 'bogus')), types(base));
});

test('removeSection removes by index, out-of-range is a no-op', () => {
  const base = fresh();
  const out = removeSection(base, 1);
  assert.deepEqual(types(out), ['hero', 'benefits', 'gallery', 'reviews', 'orderForm']);
  assert.equal(base.length, 6); // input not mutated
  assert.deepEqual(types(removeSection(base, 99)), types(base));
  assert.deepEqual(types(removeSection(base, -1)), types(base));
});

test('moveSection reorders up/down and clamps at the edges', () => {
  const base = fresh();
  assert.deepEqual(types(moveSection(base, 1, -1)).slice(0, 2), ['offer', 'hero']);
  assert.deepEqual(types(moveSection(base, 0, 1)).slice(0, 2), ['offer', 'hero']);
  assert.deepEqual(types(moveSection(base, 0, -1)), types(base)); // already first
  assert.deepEqual(types(moveSection(base, 5, 1)), types(base)); // already last
  assert.deepEqual(types(moveSection(base, 42, 1)), types(base));
  // A round trip restores the original order.
  assert.deepEqual(types(moveSection(moveSection(base, 2, 1), 3, -1)), types(base));
});

test('toggleSectionHidden flips the flag and persists via sanitize', () => {
  const base = fresh();
  const hidden = toggleSectionHidden(base, 0);
  assert.equal(hidden[0].hidden, true);
  assert.equal(base[0].hidden, undefined); // input not mutated
  const shown = toggleSectionHidden(hidden, 0);
  assert.equal(shown[0].hidden, undefined); // flag removed, not set false
  assert.deepEqual(types(toggleSectionHidden(base, 9)), types(base));
});

test('setSectionData replaces data, ignores junk', () => {
  const base = fresh();
  const out = setSectionData(base, 0, { headline: 'নতুন হেডলাইন' });
  assert.equal(out[0].data.headline, 'নতুন হেডলাইন');
  assert.notEqual(base[0].data.headline, 'নতুন হেডলাইন');
  assert.deepEqual(types(setSectionData(base, 0, 'nope')), types(base));
  assert.equal(setSectionData(base, 0, null)[0].data.headline, base[0].data.headline);
});

test('sanitizeSections drops unknown/malformed entries and coerces data', () => {
  const messy = [
    { type: 'hero', data: { headline: 'ঠিক আছে' } },
    { type: 'evil-widget', data: { x: 1 } },          // unknown type → dropped
    'garbage', null, 42,                              // non-objects → dropped
    { type: 'faq' },                                  // missing data → {}
    { type: 'offer', data: 'not-an-object' },         // bad data → {}
    { type: 'hero', data: {}, hidden: true },         // hidden survives
    { type: 'hero', data: {}, hidden: 'yes' },        // non-true hidden → dropped flag
    { data: {} },                                     // no type → dropped
  ];
  const clean = sanitizeSections(messy);
  assert.deepEqual(types(clean), ['hero', 'faq', 'offer', 'hero', 'hero']);
  assert.deepEqual(clean[1].data, {});
  assert.deepEqual(clean[2].data, {});
  assert.equal(clean[3].hidden, true);
  assert.equal(clean[4].hidden, undefined);
  assert.deepEqual(sanitizeSections('nope'), []);
  assert.deepEqual(sanitizeSections(null), []);
  assert.deepEqual(sanitizeSections(undefined), []);
});

test('visibleSections is what the public page renders: hidden + unknown gone', () => {
  const base = fresh();
  const withHidden = toggleSectionHidden(toggleSectionHidden(base, 1), 4); // hide offer + reviews
  assert.deepEqual(types(visibleSections(withHidden)), ['hero', 'benefits', 'gallery', 'orderForm']);
  // Raw stored junk cannot leak into the render list either.
  const junk = [{ type: 'hero', data: {} }, { type: 'nope', data: {} }, { type: 'faq', data: {}, hidden: true }];
  assert.deepEqual(types(visibleSections(junk)), ['hero']);
  assert.deepEqual(visibleSections(undefined), []);
});

test('add → reorder → hide → remove round trip persists through sanitize', () => {
  let list = fresh();
  list = addSection(list, 'faq');
  list = moveSection(list, list.length - 1, -1); // faq one step up
  list = toggleSectionHidden(list, 0); // hide hero
  list = removeSection(list, 2);
  const stored = sanitizeSections(JSON.parse(JSON.stringify(list))); // store round-trip
  assert.deepEqual(stored, list);
  assert.equal(stored[0].hidden, true);
  assert.ok(!types(visibleSections(stored)).includes('hero'));
});
