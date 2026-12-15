// Phase 31b — Duplicate in the right-click context menu:
// right-click any text/section → Duplicate deep-copies the whole
// section (content, styles, links, bg, hidden) right below the
// original, selects the copy, preview updates instantly and the
// dirty snapshot enables Publish.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { duplicateSection, sanitizeSections } from '../lib/page-sections.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const edit = read('app/dashboard/pages/[id]/edit/page.js');

const secs = () => ([
  { type: 'hero', data: { headline: 'A' } },
  {
    type: 'benefits', bg: '#123456', hidden: true,
    data: {
      title: 'B', items: ['x', 'y'],
      styles: { title: { color: '#e11d48', fontSize: 44 } },
      links: { title: '#order' },
    },
  },
  { type: 'faq', data: { title: 'C' } },
]);

test('duplicate inserts an identical copy right below the original', () => {
  const out = duplicateSection(secs(), 1);
  assert.equal(out.length, 4);
  assert.deepEqual(out[2], out[1]);
  assert.equal(out[0].data.headline, 'A');
  assert.equal(out[3].data.title, 'C');
});

test('copy is deep: editing it never touches the original', () => {
  const out = duplicateSection(secs(), 1);
  out[2].data.title = 'changed';
  out[2].data.items.push('z');
  out[2].data.styles.title.color = '#000000';
  out[2].bg = '#ffffff';
  assert.equal(out[1].data.title, 'B');
  assert.deepEqual(out[1].data.items, ['x', 'y']);
  assert.equal(out[1].data.styles.title.color, '#e11d48');
  assert.equal(out[1].bg, '#123456');
});

test('duplicate keeps bg/hidden/styles/links and survives sanitize', () => {
  const out = sanitizeSections(duplicateSection(secs(), 1));
  assert.equal(out.length, 4);
  assert.equal(out[2].bg, '#123456');
  assert.equal(out[2].hidden, true);
  assert.equal(out[2].data.styles.title.fontSize, 44);
  assert.equal(out[2].data.links.title, '#order');
});

test('duplicate at edges and out-of-range', () => {
  assert.equal(duplicateSection(secs(), 0)[1].data.headline, 'A');
  const last = duplicateSection(secs(), 2);
  assert.equal(last.length, 4);
  assert.equal(last[3].data.title, 'C');
  assert.equal(duplicateSection(secs(), 9).length, 3);
  assert.equal(duplicateSection(secs(), -1).length, 3);
  assert.deepEqual(duplicateSection(null, 0), []);
});

test('editor menu has Duplicate wired to duplicateSection + select copy', () => {
  assert.ok(edit.includes('onClick={ctxDuplicate}>Duplicate</button>'));
  assert.ok(edit.includes('setSections((prev) => duplicateSection(prev, sec));'));
  assert.ok(edit.includes('setSelection({ sec: sec + 1, field });'));
  // Menu order: Copy, Paste Style, Duplicate, Delete.
  const menu = edit.slice(edit.indexOf('ws-ctx-menu'));
  const order = ['>Copy<', '>Paste Style<', '>Duplicate<', '>Delete<']
    .map((s) => menu.indexOf(s));
  assert.ok(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])));
});
