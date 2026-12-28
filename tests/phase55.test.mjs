// Phase 55 — product form: right column stays visible
// (image/gallery/category/brand) and a beautiful medium Publish
// button in a sticky top bar (+ same button at form end),
// replacing the old full-width save bar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const form = readFileSync(new URL('../app/dashboard/products/ProductForm.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../app/dashboard/dashboard.css', import.meta.url), 'utf8');

test('right column has image, gallery, category, brand', () => {
  const side = form.slice(form.indexOf('pf-side'));
  for (const label of ['প্রোডাক্টের ছবি', 'গ্যালারি ছবি', 'ক্যাটাগরি', 'ব্র্যান্ড']) {
    assert.ok(side.includes(label), label);
  }
  assert.match(css, /\.pf-layout \{[^}]*grid-template-columns: minmax\(0, 1fr\) 300px/);
  // mobile: single column, side stacks below (never hidden)
  assert.match(css, /@media \(max-width: 900px\) \{[^}]*\.pf-layout \{ grid-template-columns: minmax\(0, 1fr\); \}/s);
  assert.doesNotMatch(css, /\.pf-side \{[^}]*display: none/);
});

test('medium Publish button, sticky top bar, no full-width save', () => {
  assert.match(form, /pf-publish-bar/);
  assert.match(form, /Publish করুন/);
  assert.match(form, /Update করুন/);
  assert.equal((form.match(/pf-publish-btn/g) || []).length, 2); // top + foot
  assert.doesNotMatch(form, /settings-save/);
  assert.match(css, /\.pf-publish-bar \{[^}]*position: sticky/);
  assert.match(css, /\.pf-publish-btn \{[^}]*min-height: 44px/);
  assert.match(css, /\.pf-publish-btn \{[^}]*padding: 10px 30px/);
  assert.match(css, /\.pf-publish-btn \{[^}]*background: var\(--brand-grad\)/);
  assert.doesNotMatch(css, /\.pf-publish-btn \{[^}]*width: 100%/);
  assert.match(css, /\.pf-publish-foot \{[^}]*justify-content: flex-end/);
});
