// Phase 29c — Elementor toolbar + Navigator: no always-visible
// bars between canvas sections; click a section → floating
// + / ::: / × toolbar; standalone bottom add area; section
// background colour; corner List navigator with drag reorder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanSectionBg } from '../lib/section-styles.js';
import { sanitizeSections } from '../lib/page-sections.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const edit = read('app/dashboard/pages/[id]/edit/page.js');
const css = read('app/dashboard/dashboard.css');
const renderer = read('components/SectionRenderer.js');

test('canvas: no insert bars between sections, bottom add only', () => {
  assert.ok(!edit.includes('canvasInsertAt === 0'));
  // Phase 30/31: canvasInsertAt === i only inside the toolbar-+
  // placeholder box (above the section), never an always-visible bar.
  assert.ok(edit.includes('ws-canvas-placeholder'));
  assert.ok(edit.includes('ws-canvas-bottom-add'));
  assert.ok(edit.includes('canvasInsertAt === sections.length'));
});

test('section toolbar: + add, drag handle, delete on selected section', () => {
  assert.ok(edit.includes('function SectionToolbar'));
  assert.ok(edit.includes('selection?.sec === i && ('));
  assert.ok(edit.includes('<SectionToolbar index={i}'));
  // Phase 34: the left panel's per-card insert bars are gone with
  // the stacked cards; adding happens from the canvas placeholder
  // (above the section) and the bottom add area.
  assert.ok(edit.includes('onPick={(t) => pickInsert(i, t)}'), 'placeholder insert above');
  assert.ok(edit.includes('onPick={(t) => pickInsert(sections.length, t)}'), 'bottom insert');
  // Phase 30/31: toolbar + drops a placeholder above the section;
  // its folder opens the library at i (no direct list from toolbar).
  assert.ok(edit.includes('onLibrary={() => setLibraryAt(i)}'));
  assert.ok(edit.includes('onDelete={() => deleteSection(i)}'));
  assert.ok(css.includes('.ws-sec-toolbar'));
});

test('navigator list: corner List button, items, eye, drag reorder', () => {
  assert.ok(edit.includes('function NavigatorPanel'));
  assert.ok(edit.includes('ws-list-btn'));
  assert.ok(edit.includes('onSelect={selectFromNavigator}'));
  assert.ok(edit.includes('onToggleHidden='));
  assert.ok(css.includes('.ws-navigator'));
});

test('section background colour: control, sanitize, render wrap', () => {
  assert.ok(edit.includes('সেকশনের ব্যাকগ্রাউন্ড কালার'));
  assert.ok(edit.includes('onSectionBgChange={setSectionBg}'));
  assert.equal(cleanSectionBg('#A1B2C3'), '#a1b2c3');
  assert.equal(cleanSectionBg('red'), '');
  assert.equal(cleanSectionBg('javascript:alert(1)'), '');
  const out = sanitizeSections([
    { type: 'hero', data: {}, bg: '#123456' },
    { type: 'design', data: { designId: 'nope' }, bg: '#123456' },
    { type: 'faq', data: {}, bg: 'evil' },
  ]);
  assert.equal(out[0].bg, '#123456');
  assert.equal(out[1].bg, undefined);
  assert.ok(renderer.includes('ws-sec-bg'));
  assert.ok(renderer.includes('cleanSectionBg(props.section?.bg)'));
});
