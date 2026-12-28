// Phase 53 — product slug (English link) + rich text descriptions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cleanProductInput, publicProduct, productSlugify, isValidProductSlug,
  uniqueProductSlug, productSlugTaken,
} from '../lib/products.js';
import {
  sanitizeRichHtml, richTextToHtml, stripRichText, cleanRichText,
} from '../lib/rich-text.js';

const form = readFileSync(new URL('../app/dashboard/products/ProductForm.js', import.meta.url), 'utf8');
const editor = readFileSync(new URL('../components/RichTextEditor.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../app/dashboard/dashboard.css', import.meta.url), 'utf8');
const route = readFileSync(new URL('../app/api/me/[resource]/route.js', import.meta.url), 'utf8');

test('slugify: English title auto-slugs, Bangla title never becomes a huge link', () => {
  assert.equal(productSlugify('Premium Honey Nut 500g'), 'premium-honey-nut-500g');
  assert.equal(productSlugify('প্রিমিয়াম হানি নাট'), '');
  assert.equal(productSlugify('Oraimo নেকব্যান্ড Pro'), 'oraimo-pro');
  assert.equal(productSlugify('  --Honey__Nut!! '), 'honey-nut');
  assert.ok(productSlugify('a '.repeat(100)).length <= 80);
  assert.equal(isValidProductSlug('honey-nut-2'), true);
  assert.equal(isValidProductSlug('-honey'), false);
  assert.equal(isValidProductSlug('হানি'), false);
});

test('cleanProductInput: slug normalised, Bangla-only slug rejected, blank = auto', () => {
  const v = cleanProductInput({ name: 'হানি নাট', price: 499, slug: 'Honey Nut' });
  assert.equal(v.ok, true);
  assert.equal(v.product.slug, 'honey-nut');
  assert.equal(cleanProductInput({ name: 'X', price: 1, slug: 'হানি-নাট' }).ok, false);
  assert.equal(cleanProductInput({ name: 'X', price: 1 }).product.slug, '');
  const patch = cleanProductInput({ slug: '' }, { partial: true });
  assert.equal(patch.product.slug, ''); // route keeps existing on blank
  assert.equal(publicProduct({ id: '1', name: 'X', price: 1, slug: 'honey-nut' }).slug, 'honey-nut');
});

test('unique slug per shop with -2 suffix, edit excludes itself', () => {
  const mine = [{ id: '1', slug: 'honey-nut' }, { id: '2', slug: 'honey-nut-2' }];
  assert.equal(productSlugTaken(mine, 'honey-nut'), true);
  assert.equal(productSlugTaken(mine, 'honey-nut', '1'), false);
  assert.equal(uniqueProductSlug(mine, 'honey-nut'), 'honey-nut-3');
  assert.equal(uniqueProductSlug(mine, 'প্রিমিয়াম হানি'), 'product');
  assert.equal(uniqueProductSlug(mine, 'watch'), 'watch');
});

test('route: live slug check + clash reject + auto slug on create', () => {
  assert.match(route, /product-slug-check/);
  assert.match(route, /productSlugTaken\(mine, v\.product\.slug\)/);
  assert.match(route, /uniqueProductSlug\(mine, v\.product\.name\)/);
  assert.match(route, /delete v\.product\.slug/); // blank PATCH keeps link
});

test('rich text sanitiser keeps formatting, kills injection', () => {
  const dirty = '<p onclick="alert(1)"><b>খাঁটি</b> <span style="color:#dc2626;font-size:99px">অফার</span>'
    + '<script>alert(1)</script><a href="javascript:alert(1)">ক্লিক</a>'
    + '<a href="https://example.com">সাইট</a><img src=x onerror=alert(1)>'
    + '<h3>হেডিং</h3><ul><li>এক</li></ul></p>';
  const clean = sanitizeRichHtml(dirty);
  assert.match(clean, /<b>খাঁটি<\/b>/);
  assert.match(clean, /color:#dc2626/);
  assert.doesNotMatch(clean, /script|onclick|onerror|javascript:|font-size|<img/);
  assert.match(clean, /href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer"/);
  assert.match(clean, /<h3>হেডিং<\/h3>/);
  assert.match(clean, /<li>এক<\/li>/);
});

test('descriptions stored sanitised; legacy plain text still renders', () => {
  const v = cleanProductInput({
    name: 'X', price: 1,
    subtitle: '<b>১০০% খাঁটি</b><script>x</script>',
    description: '<p>লাইন ১</p><p style="text-align:center">মাঝে</p>',
  });
  assert.equal(v.ok, true);
  assert.equal(v.product.subtitle, '<b>১০০% খাঁটি</b>');
  assert.match(v.product.description, /text-align:center/);
  assert.equal(richTextToHtml('সাধারণ লেখা\nদ্বিতীয় লাইন'), 'সাধারণ লেখা<br>দ্বিতীয় লাইন');
  assert.equal(richTextToHtml('<b>বোল্ড</b>'), '<b>বোল্ড</b>');
  assert.equal(stripRichText('<p><b>খাঁটি</b> মধু</p><p>৫০০ গ্রাম</p>'), 'খাঁটি মধু ৫০০ গ্রাম');
  assert.equal(cleanRichText('<p><br></p>', 4000), '');
  assert.equal(cleanRichText('x'.repeat(4001), 4000), null);
});

test('form: slug row under title, rich editors, bigger boxes', () => {
  const titleAt = form.indexOf('প্রোডাক্টের টাইটেল');
  const slugAt = form.indexOf('pf-slug-row');
  const shortAt = form.indexOf('সংক্ষিপ্ত বিবরণ');
  assert.ok(titleAt < slugAt && slugAt < shortAt);
  assert.match(form, /\/product\//);
  assert.match(form, /product-slug-check/);
  assert.match(form, /এই লিংকটা খালি আছে/);
  assert.match(form, /slug: productSlugify\(values\.slug\)/);
  assert.equal((form.match(/<RichTextEditor/g) || []).length, 2);
  assert.match(form, /<RichTextEditor tall/);
  assert.doesNotMatch(form, /<textarea/);
  // Phase 54 minimal editor: no permanent toolbar, floating pill only
  assert.doesNotMatch(editor, /rte-toolbar|formatBlock|insertUnorderedList|createLink/);
  for (const cmd of ['bold', 'foreColor', 'stepSize', 'selectionchange']) {
    assert.ok(editor.includes(cmd), cmd);
  }
  assert.match(css, /\.rte-body \{[^}]*min-height: 120px/);
  assert.match(css, /\.rte-tall \.rte-body \{ min-height: 300px/);
});
