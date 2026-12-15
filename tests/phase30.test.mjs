// Phase 30 — owner screenshot fixes:
// 1. Design-section SVG icons rendered as a dot because the
//    supplied markup has unclosed shape tags (<circle><path> nest
//    inside each other and never paint). renderDesign now
//    normalizes them to self-closing siblings + viewBox case.
// 2. Toolbar + no longer opens a list — it drops an empty dashed
//    placeholder box (+ / folder icons), same behaviour as the
//    bottom add area. (Phase 31 moved it ABOVE the section.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeSvgMarkup, renderDesign } from '../lib/design-render.js';
import data from '../lib/design-library-data.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const edit = read('app/dashboard/pages/[id]/edit/page.js');
const css = read('app/dashboard/dashboard.css');

test('svg icons: unclosed shape tags become self-closing siblings', () => {
  const cart = '<svg viewbox="0 0 24 24" fill="none"><circle cx="9" cy="21" r="1.6"><circle cx="20" cy="21" r="1.6"><path d="M1 1h4l2.68 13.39"></svg>';
  const out = normalizeSvgMarkup(cart);
  assert.ok(out.includes('viewBox="0 0 24 24"'), out);
  assert.ok(out.includes('<circle cx="9" cy="21" r="1.6" />'), out);
  assert.ok(out.includes('<circle cx="20" cy="21" r="1.6" />'), out);
  assert.ok(out.includes('<path d="M1 1h4l2.68 13.39" />'), out);
  // Already self-closed markup is untouched in shape.
  assert.equal(normalizeSvgMarkup('<path d="M1 1" />'), '<path d="M1 1" />');
});

test('svg icons: every design renders with no unclosed shape tags', () => {
  assert.ok(data.designs.length >= 99);
  for (const d of data.designs) {
    const r = renderDesign({ designId: d.id, fields: {} }, 't30');
    assert.ok(r, d.id);
    const unclosed = r.html.match(/<(circle|path|rect|line|polyline|polygon|ellipse|use|stop)\b[^>]*[^/]>/g);
    assert.equal(unclosed, null, `${d.id}: ${unclosed}`);
    assert.ok(!r.html.includes('viewbox='), d.id);
  }
  // The exact owner-screenshot case: ebook FAQ cart icon + header CTA.
  const faq = renderDesign({ designId: 'tpl-ebook-faq', fields: {} }, 't30').html;
  assert.ok(faq.includes('<path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />'));
});

test('toolbar +: placeholder box, no direct list menu', () => {
  assert.ok(!edit.includes('ws-sec-add-menu'), 'old list menu gone');
  assert.ok(edit.includes('ws-canvas-placeholder'), 'placeholder box rendered');
  assert.ok(edit.includes('placeholderAt === i ?'), 'placeholder above clicked section (Phase 31)');
  // Placeholder uses the same canvas InsertBar (+ picker / folder
  // library) as the bottom add area.
  const ph = edit.slice(edit.indexOf('ws-canvas-placeholder'));
  assert.ok(ph.includes('<InsertBar canvas'), 'same +/folder bar as bottom');
  assert.ok(ph.includes('onLibrary={() => setLibraryAt(i)}'), 'folder opens library at that index');
  assert.ok(css.includes('.dash-shell .ws-canvas-placeholder'), 'dashed box style');
  assert.ok(css.match(/\.ws-canvas-placeholder \{[^}]*dashed/), 'dashed border');
});
