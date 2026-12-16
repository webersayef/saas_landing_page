// Phase 36 — colour system fixes + thank-you mobile refinement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderDesign } from '../lib/design-render.js';
import { sanitizeSections } from '../lib/page-sections.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('phase36 design button field bg paints whole anchor', () => {
  const r = renderDesign(
    { designId: 'header-1', fields: {}, styles: { f8: { bg: '#123456' } }, links: {} },
    's0', { annotate: true },
  );
  assert.ok(r.html.includes('<a class="btn" href="#order" style="background:#123456!important">'),
    'anchor carries the background');
});

test('phase36 section colour/bg survive sanitise for every type', () => {
  const out = sanitizeSections([
    { type: 'ctaBanner', data: {}, color: '#112233', bg: '#445566' },
    { type: 'hero', data: {}, color: '#112233', bg: '#445566' },
    { type: 'codeBox', data: { code: '<p>x</p>' }, color: '#112233', bg: '#445566' },
    { type: 'design', data: { designId: 'header-1', fields: {}, color: '#112233' }, bg: '#445566' },
  ]);
  assert.equal(out.length, 4);
  for (const s of out.slice(0, 3)) assert.equal(s.color, '#112233');
  assert.equal(out[3].data.color, '#112233');
  for (const s of out) assert.equal(s.bg, '#445566');
});

test('phase36 colour rules win + checkout theme single source', () => {
  const css = read('app/globals.css');
  for (const k of [
    '.page-shell .ws-sec-color .btn',
    '.ws-sec-color .contact-wa',
    '.ws-sec-bg .ws-design-sec > div > :first-child',
    '.co2-title { margin: 0 0 14px; font-size: 20px; font-weight: 800; color: var(--co-theme); }',
    '.ty-meta-grid strong { font-size: 14.5px',
    '.ty-details h2, .ty-customer-box h2 { font-size: 17px',
  ]) assert.ok(css.includes(k), `css ${k}`);

  const renderer = read('components/SectionRenderer.js');
  for (const k of [
    "cleanSectionColor(props.section?.color) || pageTheme",
    'checkoutTheme = pageSettings.checkoutStyle.themeColor',
    "btnFp('ctaText')", "'--ws-sec-bg': bg",
  ]) assert.ok(renderer.includes(k), `renderer ${k}`);

  const editor = read('app/dashboard/pages/[id]/edit/page.js');
  for (const k of ['isCheckout', 'hideColors={isCheckout}',
    'next.themeColor !== design.themeColor']) {
    assert.ok(editor.includes(k), `editor ${k}`);
  }

  const shell = read('components/PageShell.js');
  assert.ok(shell.includes("'--tpl-primary': d.themeColor || theme.primary"));
  assert.ok(shell.includes("'--ws-page-theme': d.themeColor"));

  const settings = read('app/dashboard/pages/[id]/settings/page.js');
  assert.ok(settings.includes('co-theme-swatch'), 'checkout presets');
  assert.ok(settings.includes("settings.checkoutStyle.themeColor"),
    'checkout custom colour input');
});
