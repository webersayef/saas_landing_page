// Phase 18 — editor completion: drag-drop reorder, insert-anywhere,
// on/off toggle, custom HTML/CSS/JS code-box (sandboxed), and the
// explicit Save step in the new-page flow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const { SECTIONS, SECTION_TYPES, buildSections } = await import('../lib/templates.js');
const {
  insertSection, reorderSection, moveSection, toggleSectionHidden,
  sanitizeSections, visibleSections, newSection,
} = await import('../lib/page-sections.js');
const {
  buildCodeBoxDocument, sanitizeCodeBoxData, codeBoxHasContent,
  CODE_BOX_SANDBOX, CODE_BOX_MAX_LENGTH, CODE_BOX_HEIGHT_MESSAGE,
} = await import('../lib/code-box.js');

const types = (list) => list.map((s) => s.type);
const base = buildSections('classic-sales', { name: 'পণ্য', price: 100 });

test('codeBox is a known section type with one combined code field', () => {
  assert.ok(SECTION_TYPES.includes('codeBox'));
  assert.equal(SECTION_TYPES.length, 14); // + design (Phase 25)
  const s = newSection('codeBox');
  assert.ok(s.data.code.includes('<div'));
  assert.equal(s.data.height, 0);
  // No template ships it — it is added from the editor picker only.
  for (const id of ['classic-sales', 'story-style', 'quick-order', 'salat-hijab', 'watch']) {
    assert.ok(!types(buildSections(id, null)).includes('codeBox'), id);
  }
});

test('insertSection adds at any position and clamps', () => {
  assert.equal(types(insertSection(base, 'faq', 0))[0], 'faq');
  assert.equal(types(insertSection(base, 'faq', 2))[2], 'faq');
  assert.equal(types(insertSection(base, 'faq', 999)).at(-1), 'faq');
  assert.equal(types(insertSection(base, 'faq', -5))[0], 'faq');
  assert.deepEqual(types(insertSection(base, 'bogus', 1)), types(base));
  assert.equal(insertSection([], 'codeBox', 0)[0].type, 'codeBox');
  // Immutable: input untouched.
  const before = types(base);
  insertSection(base, 'faq', 0);
  assert.deepEqual(types(base), before);
});

test('reorderSection is drag-drop semantics (move from → to)', () => {
  const moved = reorderSection(base, 0, 2);
  assert.deepEqual(types(moved).slice(0, 3), ['offer', 'benefits', 'hero']);
  const back = reorderSection(moved, 2, 0);
  assert.deepEqual(types(back), types(base));
  assert.deepEqual(types(reorderSection(base, 1, 1)), types(base));
  assert.deepEqual(types(reorderSection(base, 0, 99)), types(base));
  assert.deepEqual(types(reorderSection(base, -1, 0)), types(base));
});

test('on/off toggle still round-trips through sanitize + visible', () => {
  const off = toggleSectionHidden(base, 1);
  assert.equal(off[1].hidden, true);
  assert.ok(!types(visibleSections(off)).includes('offer'));
  const on = toggleSectionHidden(off, 1);
  assert.ok(!('hidden' in on[1]));
  assert.deepEqual(types(visibleSections(on)), types(base));
  // Up/down buttons keep working alongside drag-drop.
  assert.deepEqual(types(moveSection(base, 0, 1)).slice(0, 2), ['offer', 'hero']);
});

test('code-box document wraps a pasted HTML+CSS+JS block verbatim', () => {
  const code = '<div class="x">হ্যালো</div><style>.x{color:red}</style>'
    + '<script>document.querySelector(".x").textContent="বদলেছে"</script>';
  const doc = buildCodeBoxDocument({ code });
  assert.ok(doc.startsWith('<!DOCTYPE html>'));
  assert.ok(doc.includes(code), 'pasted block must be verbatim');
  assert.ok(doc.includes(CODE_BOX_HEIGHT_MESSAGE), 'height reporter injected');
  assert.ok(doc.includes('width=device-width'), 'mobile viewport');
});

test('code-box accepts a full pasted document and split fields', () => {
  const full = '<!DOCTYPE html><html><head><title>t</title></head>'
    + '<body><h1>পুরো পেজ</h1></body></html>';
  const doc = buildCodeBoxDocument({ code: full });
  assert.ok(doc.includes('<h1>পুরো পেজ</h1>'));
  assert.ok(doc.indexOf(CODE_BOX_HEIGHT_MESSAGE) < doc.indexOf('</body>'));
  assert.equal((doc.match(/<!DOCTYPE/g) || []).length, 1, 'no double wrapping');

  const split = buildCodeBoxDocument({ html: '<p>hi</p>', css: 'p{color:blue}', js: 'console.log(1)' });
  assert.ok(split.includes('<style>p{color:blue}</style>'));
  assert.ok(split.includes('<p>hi</p>'));
  assert.ok(split.includes('<script>console.log(1)</script>'));
});

test('code-box sandbox never grants same-origin or top navigation', () => {
  assert.ok(CODE_BOX_SANDBOX.includes('allow-scripts'));
  assert.ok(!CODE_BOX_SANDBOX.includes('allow-same-origin'));
  assert.ok(!CODE_BOX_SANDBOX.includes('allow-top-navigation'));
  const comp = read('components/CodeBoxSection.js');
  assert.ok(comp.includes('sandbox={CODE_BOX_SANDBOX}'));
  assert.ok(comp.includes('srcDoc={doc}'));
  assert.ok(comp.includes('e.source !== frameRef.current.contentWindow'),
    'height messages only from this iframe');
  const renderer = read('components/SectionRenderer.js');
  assert.ok(renderer.includes("case 'codeBox'"));
});

test('sanitize caps and normalises code-box data, drops junk fields', () => {
  const out = sanitizeSections([{
    type: 'codeBox',
    data: {
      title: 'শিরোনাম', code: 'x'.repeat(CODE_BOX_MAX_LENGTH + 50),
      height: 99999, evil: { nested: true }, js: 42,
    },
  }]);
  assert.equal(out[0].data.code.length, CODE_BOX_MAX_LENGTH);
  assert.equal(out[0].data.height, 10000);
  assert.equal(out[0].data.js, '');
  assert.ok(!('evil' in out[0].data));
  assert.equal(sanitizeCodeBoxData(null).height, 0);
  assert.equal(sanitizeCodeBoxData({ height: -3 }).height, 0);
  assert.ok(codeBoxHasContent({ code: '<p>x</p>' }));
  assert.ok(!codeBoxHasContent({ code: '   ' }));
  // Hidden code-box stays hidden on the public page.
  const hidden = sanitizeSections([{ type: 'codeBox', hidden: true, data: { code: '<p>x</p>' } }]);
  assert.equal(visibleSections(hidden).length, 0);
});

test('editor UI: drag handle, toggle switch, insert-anywhere, Publish bar', () => {
  const editor = read('app/dashboard/pages/[id]/edit/page.js');
  assert.ok(editor.includes('drag-handle'), 'drag handle');
  assert.ok(editor.includes('draggable'), 'HTML5 drag');
  assert.ok(editor.includes('reorderSection'), 'drop reorders');
  assert.ok(editor.includes('moveSection'), 'up/down buttons kept for mobile');
  assert.ok(editor.includes('sec-toggle'), 'on/off switch');
  assert.ok(editor.includes('InsertBar'), 'insert bar between sections');
  assert.ok(editor.includes('insertSection'), 'insert at position');
  // Phase 29: one Publish button at the top (no bottom save bar).
  assert.ok(editor.includes('editor-publish-btn'), 'publish button');
  assert.ok(editor.includes('Publish করুন'), 'explicit Publish label');
  assert.ok(!editor.includes('editor-savebar'), 'bottom save bar gone');
  assert.ok(editor.includes('এডিট করুন'), 'per-section edit toggle');
});

test('new-page flow: title → product → template select → explicit Save', () => {
  const page = read('app/dashboard/pages/new/page.js');
  for (const label of ['ধাপ ১', 'ধাপ ২', 'ধাপ ৩', 'ধাপ ৪', 'Save করুন — পেজ তৈরি করুন']) {
    assert.ok(page.includes(label), label);
  }
  assert.ok(page.includes('সিলেক্ট হয়েছে'), 'card shows selected state');
  assert.ok(!page.includes('ইম্পোর্ট করুন'), 'no instant-create import button');
  assert.ok(page.includes('আগে পেজের টাইটেল লিখুন'), 'title validation message');
  assert.ok(page.includes('/edit`);'), 'Save lands in the editor');
  assert.ok(page.includes('/template-thumbs/'), 'screenshot picker kept');
  assert.ok(!page.includes('<iframe'), 'no iframe previews in picker');
});
