// Phase 33 — page width (1240 default), mobile side padding,
// Elementor image/gallery boxes, image size, section colours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanPageDesign, cleanPageWidth, DEFAULT_PAGE_WIDTH } from '../lib/page-design.js';
import { cleanFieldStyle, fieldStyleCss, copiedStyleFor, applyCopiedStyle } from '../lib/section-styles.js';
import { sanitizeSections } from '../lib/page-sections.js';
import { renderDesign } from '../lib/design-render.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('phase33 page width: existing pages default 1240, clamped', () => {
  assert.equal(DEFAULT_PAGE_WIDTH, 1240);
  assert.equal(cleanPageDesign(null).pageWidth, 1240);
  assert.equal(cleanPageDesign({}).pageWidth, 1240);
  assert.equal(cleanPageDesign({ pageWidth: 1100 }).pageWidth, 1100);
  assert.equal(cleanPageWidth(100), 720);
  assert.equal(cleanPageWidth(9999), 1600);
  assert.equal(cleanPageWidth('evil'), 1240);
  const css = read('app/globals.css');
  assert.ok(css.includes('width: min(100%, var(--ws-page-width, 1240px))'));
  assert.ok(css.includes('padding-left: 14px; padding-right: 14px'), 'mobile side padding');
  assert.ok(!css.includes('.lp-checkout { max-width: 1080px; }'), 'checkout second cap gone');
  assert.ok(!css.includes('.lp-sec { max-width: 760px;'), 'section 760 cap gone');
  const renderer = read('components/SectionRenderer.js');
  assert.ok(!renderer.includes('maxWidth: 760'), 'classic 760 wrap gone');
  assert.ok(!renderer.includes('maxWidth: 1080'), 'design checkout 1080 cap gone');
  assert.ok(read('components/PageDesignCard.js').includes('পেজের প্রস্থ — ডেস্কটপ'));
  assert.ok(read('components/PageShell.js').includes("'--ws-page-width'"));
});

test('phase33 image size style sanitised + design img rendered', () => {
  assert.deepEqual(
    cleanFieldStyle({ imageWidth: 65, imageHeight: 320, imageFit: 'contain' }),
    { imageWidth: 65, imageHeight: 320, imageFit: 'contain' },
  );
  assert.equal(cleanFieldStyle({ imageWidth: 5, imageHeight: 9999, imageFit: 'evil' }), null);
  assert.ok(fieldStyleCss({ imageWidth: 65, imageHeight: 320 })
    .includes('width:65%!important'));
  const r = renderDesign({
    designId: 'header-1',
    fields: { f1: '/x.jpg' },
    styles: { f1: { imageWidth: 65, imageHeight: 320, imageFit: 'contain' } },
  }, 't1', { annotate: true });
  assert.ok(r.html.includes('data-ws-field="f1"'), 'image click marker on img');
  assert.ok(r.html.includes('width:65%!important'), 'preview/storefront width');
  assert.ok(r.html.includes('height:320px!important'), 'preview/storefront height');
  const slider = renderDesign({ designId: 'slider-1', fields: {} }, 't3', { annotate: true });
  assert.ok(slider.html.includes('data-ws-field="f3"'), 'slider image click marker');
  const empty = renderDesign({ designId: 'header-1', fields: { f1: '' } }, 't2');
  assert.ok(!empty.html.includes('src=""'), 'removed image leaves no broken img');
});

test('phase33 section main + bg colour survive sanitize/copy/paste', () => {
  const [classic] = sanitizeSections([{ type: 'hero', data: {}, bg: '#112233', color: '#AABBCC' }]);
  assert.equal(classic.bg, '#112233');
  assert.equal(classic.color, '#aabbcc');
  const copied = copiedStyleFor(classic, null);
  assert.deepEqual(copied, { bg: '#112233', color: '#aabbcc' });
  const [pasted] = applyCopiedStyle([{ type: 'design', data: { designId: 'header-1', fields: {}, color: '' } }], 0, null, copied);
  assert.equal(pasted.bg, '#112233');
  assert.equal(pasted.data.color, '#aabbcc');
});

test('phase33 editor: image box, gallery multi-select, style colours', () => {
  const editor = read('app/dashboard/pages/[id]/edit/page.js');
  for (const k of ['ws-image-box', 'ছবি পরিবর্তন করুন', 'ws-gallery-box',
    'স্লাইডারের ছবিসমূহ', 'replaceOnPick', 'ছবির প্রস্থ', 'ছবির উচ্চতা',
    'সেকশনের প্রধান কালার', 'সেকশনের ব্যাকগ্রাউন্ড কালার']) {
    assert.ok(editor.includes(k), `editor ${k}`);
  }
  assert.ok(!editor.includes('ছবির লিংক (URL)'), 'no image URL label');
  assert.ok(!editor.includes('ছবির লিংকসমূহ'), 'no gallery URL label');
  const picker = read('components/MediaPicker.js');
  assert.ok(picker.includes('multiple = true'), 'picker multi mode');
  assert.ok(picker.includes('multiple={multiple}'), 'upload multi follows mode');
});
