// Phase 31 — owner editor corrections:
// 1. Toolbar + placeholder box appears ABOVE the clicked section
//    (insert position above it); bottom add area unchanged.
// 2. List/Navigator button did nothing live: the panel was
//    absolute inside the scrollable canvas, so once the preview
//    was scrolled it opened above the visible frame. It now
//    anchors to the preview card, outside the scroll frame.
// 3. Right-click context menu in the canvas: Copy (element
//    style), Paste Style (disabled until copied), Delete (field
//    cleared / section deleted with confirm). White minimal
//    menu, closes on outside click / Esc / scroll, browser menu
//    suppressed in the canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  copiedStyleFor, applyCopiedStyle, clearElementField,
} from '../lib/section-styles.js';
import { sanitizeSections } from '../lib/page-sections.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const edit = read('app/dashboard/pages/[id]/edit/page.js');
const css = read('app/dashboard/dashboard.css');

test('placeholder above section: insert index is the section itself', () => {
  assert.ok(edit.includes('addActive={placeholderAt === i}'));
  assert.ok(edit.includes('const next = placeholderAt === i ? null : i;'));
  // Placeholder node renders BEFORE the section node.
  assert.ok(edit.includes('placeholderAt === i ? [(\n                  <div key={`ph-${i}`}'));
  assert.ok(edit.includes('), node] : [node])}'));
  // Adding from the placeholder inserts above that section.
  const ph = edit.slice(edit.indexOf('ws-canvas-placeholder'));
  assert.ok(ph.includes('onPick={(t) => pickInsert(i, t)}'));
  assert.ok(ph.includes('onLibrary={() => setLibraryAt(i)}'));
  assert.ok(edit.includes('title="উপরে নতুন সেকশন যোগ করুন"'));
  // Bottom add area unchanged.
  assert.ok(edit.includes('ws-canvas-bottom-add'));
  assert.ok(edit.includes('onPick={(t) => pickInsert(sections.length, t)}'));
  assert.ok(edit.includes('onLibrary={() => setLibraryAt(sections.length)}'));
});

test('navigator: anchored to preview card, outside scroll frame', () => {
  assert.ok(edit.includes('settings-group editor-preview-card'));
  assert.ok(edit.includes('onClick={() => setNavOpen((v) => !v)}'));
  // NavigatorPanel renders after the frame closes, not in canvas.
  const frameEnd = edit.indexOf('</PageShell>');
  const nav = edit.indexOf('<NavigatorPanel');
  assert.ok(nav > frameEnd, 'navigator outside canvas');
  const between = edit.slice(frameEnd, nav);
  assert.ok(between.includes('</div>\n            </div>'), 'frame closed before navigator');
  assert.ok(css.includes('.dash-shell .editor-preview-card { position: relative; }'));
  assert.ok(css.match(/\.ws-navigator \{\n  top: 68px; right: 32px;/), 'card-anchored position');
});

test('context menu: copy/paste/delete wiring in editor', () => {
  assert.ok(edit.includes('onContextMenu={onPreviewContextMenu}'));
  assert.ok(edit.includes('e.preventDefault();'));
  assert.ok(edit.includes('className="ws-ctx-menu"'));
  assert.ok(edit.includes('>Copy</button>'));
  assert.ok(edit.includes('>Paste Style</button>'));
  assert.ok(edit.includes('>Delete</button>'));
  assert.ok(edit.includes('disabled={copiedStyle === null}'), 'paste disabled until copied');
  assert.ok(edit.includes('setCopiedStyle(copiedStyleFor(sections[ctxMenu.sec], ctxMenu.field))'));
  assert.ok(edit.includes('applyCopiedStyle(prev, sec, field, copiedStyle)'));
  assert.ok(edit.includes('clearElementField(prev, sec, field)'));
  assert.ok(edit.includes('else deleteSection(sec); // existing confirm pattern'));
  // Close on outside click / Esc / scroll.
  assert.ok(edit.includes("document.addEventListener('mousedown', onDown)"));
  assert.ok(edit.includes("if (e.key === 'Escape') close();"));
  assert.ok(edit.includes("document.addEventListener('scroll', close, true)"));
  assert.ok(css.match(/\.ws-ctx-menu \{[^}]*position: fixed;[^}]*background: #fff;/s));
});

test('copy/paste style: field style round-trip via data.styles', () => {
  const sections = [
    { type: 'hero', data: { headline: 'A', styles: { headline: { color: '#ff0000', fontSize: 42, evil: 'x' } } } },
    { type: 'hero', data: { headline: 'B' } },
  ];
  const copied = copiedStyleFor(sections[0], 'headline');
  assert.deepEqual(copied, { color: '#ff0000', fontSize: 42 });
  const out = applyCopiedStyle(sections, 1, 'headline', copied);
  assert.deepEqual(out[1].data.styles.headline, { color: '#ff0000', fontSize: 42 });
  assert.equal(sections[1].data.styles, undefined, 'immutable');
  // Survives save-time sanitize (Publish path).
  const saved = sanitizeSections(out);
  assert.deepEqual(saved[1].data.styles.headline, { color: '#ff0000', fontSize: 42 });
  // Copying a default look = {} and pasting it clears custom style.
  assert.deepEqual(copiedStyleFor(sections[1], 'headline'), {});
  const cleared = applyCopiedStyle(out, 1, 'headline', {});
  assert.equal(cleared[1].data.styles.headline, undefined);
});

test('copy/paste style: section background + cross paste', () => {
  const sections = [
    { type: 'hero', bg: '#123456', data: {} },
    { type: 'offer', data: { styles: { text: { color: '#00aa00', bg: '#ffee00' } } } },
  ];
  assert.deepEqual(copiedStyleFor(sections[0], null), { bg: '#123456' });
  const out = applyCopiedStyle(sections, 1, null, { bg: '#123456' });
  assert.equal(out[1].bg, '#123456');
  // Field style pasted on a section applies only its bg part.
  const out2 = applyCopiedStyle(sections, 0, null, copiedStyleFor(sections[1], 'text'));
  assert.equal(out2[0].bg, '#ffee00');
  // Section bg pasted on a field becomes the field background.
  const out3 = applyCopiedStyle(sections, 1, 'text', { bg: '#123456' });
  assert.deepEqual(out3[1].data.styles.text, { bg: '#123456' });
  // Out of range is a no-op.
  assert.equal(applyCopiedStyle(sections, 9, 'text', { color: '#111111' }), sections);
});

test('delete element: field cleared sensibly, style/link dropped', () => {
  const sections = [
    { type: 'hero', data: { headline: 'Hi', price: 500, items: ['a'], endsAtMidnight: true,
      styles: { headline: { color: '#ff0000' } }, links: { headline: '#order' } } },
    { type: 'design', data: { designId: 'x', fields: { title: 'T' },
      styles: { title: { fontSize: 30 } } } },
  ];
  let out = clearElementField(sections, 0, 'headline');
  assert.equal(out[0].data.headline, '');
  assert.equal(out[0].data.styles.headline, undefined);
  assert.equal(out[0].data.links.headline, undefined);
  out = clearElementField(sections, 0, 'price');
  assert.equal(out[0].data.price, 0);
  out = clearElementField(sections, 0, 'items');
  assert.deepEqual(out[0].data.items, []);
  out = clearElementField(sections, 0, 'endsAtMidnight');
  assert.equal(out[0].data.endsAtMidnight, false);
  out = clearElementField(sections, 1, 'title');
  assert.equal(out[1].data.fields.title, '');
  assert.equal(out[1].data.styles.title, undefined);
  assert.equal(sections[0].data.headline, 'Hi', 'immutable');
});
