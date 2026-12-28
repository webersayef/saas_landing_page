// Phase 52 — product form two-column redesign + category/brand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanProductInput, publicProduct } from '../lib/products.js';

const form = readFileSync(new URL('../app/dashboard/products/ProductForm.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../app/dashboard/dashboard.css', import.meta.url), 'utf8');
const newPage = readFileSync(new URL('../app/dashboard/products/new/page.js', import.meta.url), 'utf8');
const editPage = readFileSync(new URL('../app/dashboard/products/[id]/edit/page.js', import.meta.url), 'utf8');

test('category + brand validate and default empty', () => {
  const v = cleanProductInput({ name: 'Oraimo Neckband', price: 499, category: ' ইলেকট্রনিক্স ', brand: 'Oraimo' });
  assert.equal(v.ok, true);
  assert.equal(v.product.category, 'ইলেকট্রনিক্স');
  assert.equal(v.product.brand, 'Oraimo');
  const bare = cleanProductInput({ name: 'X', price: 10 });
  assert.equal(bare.product.category, '');
  assert.equal(bare.product.brand, '');
  assert.equal(cleanProductInput({ name: 'X', price: 10, category: 'a'.repeat(101) }).ok, false);
  const patch = cleanProductInput({ brand: 'Sony' }, { partial: true });
  assert.equal(patch.product.brand, 'Sony');
  assert.equal('category' in patch.product, false);
});

test('publicProduct carries category + brand', () => {
  const p = publicProduct({ id: '1', name: 'X', price: 10, category: 'ক্যাট', brand: 'ব্র্যান্ড' });
  assert.equal(p.category, 'ক্যাট');
  assert.equal(p.brand, 'ব্র্যান্ড');
});

test('form is two-column: left main, right small side', () => {
  assert.match(form, /pf-layout/);
  assert.match(form, /pf-main/);
  assert.match(form, /pf-side/);
  // left column order: title → short → long → regular → sale
  const order = ['প্রোডাক্টের টাইটেল', 'সংক্ষিপ্ত বিবরণ', 'বিস্তারিত বিবরণ', 'রেগুলার দাম', 'অফার / সেল দাম']
    .map((t) => form.indexOf(t));
  assert.ok(order.every((i) => i >= 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  // right column: image, gallery, category, brand — after left
  const side = ['প্রোডাক্টের ছবি', 'গ্যালারি ছবি', '>ক্যাটাগরি<', '>ব্র্যান্ড<'].map((t) => form.indexOf(t));
  assert.ok(side.every((i) => i > order[4]));
  assert.deepEqual([...side].sort((a, b) => a - b), side);
  // existing fields kept
  for (const t of ['স্টক', 'সাজানোর ক্রম', 'অবস্থা', 'ভ্যারিয়েশন', 'মিডিয়া থেকে বাছুন', 'লিংক যোগ করুন']) {
    assert.ok(form.includes(t), t);
  }
  // payload carries category/brand
  assert.match(form, /category: values\.category/);
  assert.match(form, /brand: values\.brand/);
});

test('Add New Product button on top of new + edit pages', () => {
  assert.match(newPage, /\+ Add New Product/);
  assert.match(editPage, /\+ Add New Product/);
});

test('css: side column 300px, stacks on mobile', () => {
  assert.match(css, /\.pf-layout \{[^}]*grid-template-columns: minmax\(0, 1fr\) 300px/);
  assert.match(css, /@media \(max-width: 900px\) \{\s*\.dash-shell \.pf-layout \{ grid-template-columns: minmax\(0, 1fr\); \}/);
});
