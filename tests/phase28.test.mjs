// Phase 28 — Elementor-style editor: device toggle, click-to-edit,
// element panel with Content/Style tabs, per-field styles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cleanFieldStyle, cleanFieldStyles, fieldStyleCss, fieldStyleObject,
} from '../lib/section-styles.js';
import { sanitizeSections } from '../lib/page-sections.js';
import { sanitizeDesignData, DESIGN_TEMPLATES } from '../lib/design-library.js';
import { renderDesign } from '../lib/design-render.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const editor = read('app/dashboard/pages/[id]/edit/page.js');

test('field style sanitiser whitelists values', () => {
  assert.deepEqual(
    cleanFieldStyle({ color: '#FF0000', fontSize: 200, fontWeight: 700, align: 'center', bg: 'red', x: 1 }),
    { color: '#ff0000', fontWeight: 700, align: 'center' });
  assert.equal(cleanFieldStyle({ fontSize: 5 }), null);
  assert.equal(cleanFieldStyle('nope'), null);
  assert.deepEqual(cleanFieldStyles({ headline: { color: '#00ff00' }, 'bad key!': { color: '#00ff00' } }),
    { headline: { color: '#00ff00' } });
  assert.equal(fieldStyleCss({ color: '#ff0000', fontSize: 30 }), 'color:#ff0000;font-size:30px');
  assert.deepEqual(fieldStyleObject({ align: 'right', bg: '#000000' }),
    { backgroundColor: '#000000', textAlign: 'right' });
});

test('styles survive section sanitising (classic + design)', () => {
  const [classic] = sanitizeSections([
    { type: 'hero', data: { headline: 'x', styles: { headline: { color: '#123456', fontSize: 40 } } } },
  ]);
  assert.deepEqual(classic.data.styles, { headline: { color: '#123456', fontSize: 40 } });
  const tpl = DESIGN_TEMPLATES[0];
  const design = sanitizeDesignData({ designId: tpl.sections[0], fields: {}, styles: { f1: { color: '#abcdef' } } });
  assert.deepEqual(design.styles, { f1: { color: '#abcdef' } });
});

test('design render: annotate markers + styled span, storefront clean', () => {
  const tpl = DESIGN_TEMPLATES[0];
  const base = sanitizeDesignData({ designId: tpl.sections[0], fields: {} });
  const plain = renderDesign(base, 's0');
  assert.ok(!plain.html.includes('data-ws-field'), 'storefront has no markers');
  const styled = renderDesign(
    { ...base, styles: { f1: { color: '#ff0000', fontSize: 44 } } }, 's0');
  assert.ok(styled.html.includes('style="color:#ff0000;font-size:44px"'), 'style applied on storefront');
  const annotated = renderDesign(base, 's0', { annotate: true });
  assert.ok(annotated.html.includes('data-ws-field="f1"'), 'editor markers present');
});

test('editor: device toggle, click select, element panel', () => {
  assert.ok(editor.includes("setDevice('mobile')"), 'mobile device toggle');
  assert.ok(editor.includes("setDevice('desktop')"), 'desktop device toggle');
  assert.ok(editor.includes('data-ws-sec={i}'), 'preview sections mapped to editor indices');
  assert.ok(editor.includes("closest?.('[data-ws-field]')"), 'click finds field');
  assert.ok(editor.includes('ws-selected-el'), 'selected element highlighted');
  assert.ok(editor.includes('ElementPanel'), 'element panel');
  assert.ok(editor.includes('জেনারেল') && editor.includes('স্টাইল'), 'general/style tabs (Phase 29)');
  assert.ok(editor.includes('StyleControls'), 'style controls');
  const css = read('app/dashboard/dashboard.css');
  assert.ok(css.includes('.device-mobile .live-preview-canvas'), 'phone frame');
  assert.ok(css.includes('width: 390px'), 'mobile width 390');
  const renderer = read('components/SectionRenderer.js');
  assert.ok(renderer.includes("fp('headline')"), 'classic headline annotated');
  assert.ok(renderer.includes('annotate={edit}'), 'design annotate passthrough');
});
