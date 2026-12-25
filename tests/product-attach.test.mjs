import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { orderableProducts, cleanProductInput } from '../lib/products.js';
import { ensureCheckoutSection } from '../lib/page-sections.js';

// Exact owner flow: product (image+title+price only) -> Settings
// dropdown select -> Save -> visit landing page.
test('dropdown select attaches immediately (no second button)', () => {
  const src = fs.readFileSync('components/PageSettingsCards.js', 'utf8');
  assert.match(src, /attach-product-select" value=""[\s\S]*?onChange=\{\(e\) => \{[\s\S]*?onChange\(\[\.\.\.attached, e\.target\.value\]\)/);
  assert.doesNotMatch(src, /＋ সংযুক্ত করুন/);
});
test('image+title+price product attached shows via checkout', () => {
  const v = cleanProductInput({ name: 'টেস্ট', price: 777, images: ['https://x/y.jpg'], status: 'active' });
  assert.equal(v.ok, true);
  const product = { id: 'p1', ...v.product };
  const page = { productIds: ['p1'], productId: null, sections: [] };
  const sellable = orderableProducts(page, [product]);
  assert.equal(sellable[0].name, 'টেস্ট');
  assert.equal(ensureCheckoutSection(page.sections, sellable.length > 0, () => false)[0].type, 'orderForm');
});
