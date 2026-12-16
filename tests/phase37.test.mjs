// Phase 37 — checkout header band, single (our) checkout in
// templates, preview image fix, hover-scroll template cards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanPageSettings, DEFAULT_CHECKOUT_HEADER } from '../lib/page-settings.js';
import { renderDesign } from '../lib/design-render.js';
import { templateDesignDefaults, buildSections } from '../lib/templates.js';
import { getDesign } from '../lib/design-library.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('phase37 checkout header defaults on, toggle + texts clean', () => {
  const d = cleanPageSettings(null).checkoutHeader;
  assert.deepEqual(d, DEFAULT_CHECKOUT_HEADER);
  assert.equal(d.enabled, true);
  assert.equal(d.title, 'অর্ডার করতে নিচের ফর্মটি পূরণ করুন');
  const off = cleanPageSettings({
    checkoutHeader: { enabled: false, title: '  আমার শিরোনাম ', subtitle: '' },
  }).checkoutHeader;
  assert.equal(off.enabled, false);
  assert.equal(off.title, 'আমার শিরোনাম');
  assert.equal(off.subtitle, '', 'empty subtitle stays empty (line hidden)');
  const junk = cleanPageSettings({ checkoutHeader: 'x' }).checkoutHeader;
  assert.deepEqual(junk, DEFAULT_CHECKOUT_HEADER);
});

test('phase37 design image paths never double-prefix /api/img', () => {
  // Product-bound value already carries the full served path.
  const bound = renderDesign(
    { designId: 'tpl-honey-header', fields: { f7: '/api/img/template-assets/tpl-honey-1.jpg' } },
    's0',
  );
  assert.ok(bound.html.includes('src="/api/img/template-assets/tpl-honey-1.jpg"'));
  assert.ok(!bound.html.includes('/api/img/api/img/'), 'no doubled prefix');
  // Stored short path still rewrites to the served path.
  const bare = renderDesign(
    { designId: 'tpl-honey-header', fields: { f7: '/template-assets/tpl-honey-2.jpg' } },
    's0',
  );
  assert.ok(bare.html.includes('src="/api/img/template-assets/tpl-honey-2.jpg"'));
  // A value already doubled by the old bug collapses back.
  const doubled = renderDesign(
    { designId: 'tpl-honey-header', fields: { f7: '/api/img/api/img/template-assets/tpl-honey-3.jpg' } },
    's0',
  );
  assert.ok(doubled.html.includes('src="/api/img/template-assets/tpl-honey-3.jpg"'));
  assert.ok(!doubled.html.includes('/api/img/api/img/'));
});

test('phase37 template checkout theme matches template accent', () => {
  for (const id of ['tpl-honey', 'tpl-smartwatch', 'tpl-attar',
    'tpl-skincare', 'tpl-ebook', 'tpl-panjabi']) {
    const d = templateDesignDefaults(id);
    assert.ok(d.themeColor.startsWith('#'), id);
    assert.equal(d.pageSettings.checkoutStyle.themeColor, d.themeColor, id);
    // Imported sections still carry exactly one checkout section.
    const sections = buildSections(id, null);
    const checkouts = sections.filter((s) => s.type === 'design'
      && getDesign(s.data.designId)?.category === 'checkout');
    assert.equal(checkouts.length, 1, `${id} one checkout section`);
  }
  assert.equal(templateDesignDefaults('classic-sales'), null);
  assert.equal(templateDesignDefaults('nope'), null);
});

test('phase37 band in OrderForm, design checkout renders only ours', () => {
  const form = read('components/OrderForm.js');
  for (const k of ['co2-head', 'settings.checkoutHeader.enabled',
    'settings.checkoutHeader.title', 'settings.checkoutHeader.subtitle']) {
    assert.ok(form.includes(k), `orderform ${k}`);
  }
  const renderer = read('components/SectionRenderer.js');
  assert.ok(!renderer.includes('<DesignSection data={{ ...d, color:'),
    'template built-in checkout design not rendered');
  assert.ok(renderer.includes("checkoutTheme = pageSettings.checkoutStyle.themeColor"));
  const css = read('app/globals.css');
  for (const k of ['.co2-head {', 'margin: -24px -24px 22px',
    '.co2-head { margin: -18px -14px 18px',
    'color-mix(in srgb, var(--co-theme) 62%, #0b0620)']) {
    assert.ok(css.includes(k), `css ${k}`);
  }
  const settings = read('app/dashboard/pages/[id]/settings/page.js');
  assert.ok(settings.includes('settings.checkoutHeader.enabled'), 'settings toggle');
  assert.ok(settings.includes('হেডারের শিরোনাম'), 'settings title edit');
  const editor = read('app/dashboard/pages/[id]/edit/page.js');
  assert.ok(editor.includes('onCheckoutHeaderChange'), 'editor header controls');
  assert.ok(editor.includes('cleanPageSettings(design.pageSettings).checkoutHeader'));
});

test('phase37 hover-scroll cards in picker + homepage', () => {
  const dash = read('app/dashboard/dashboard.css');
  for (const k of ['container-type: inline-size',
    'translateY(calc(-100% + 125cqw))',
    'translateY(calc(-100% + 133.333cqw))',
    'transform 4.5s ease-in-out',
    'prefers-reduced-motion: no-preference']) {
    assert.ok(dash.includes(k), `dashboard css ${k}`);
  }
  const css = read('app/globals.css');
  for (const k of ['--tpl-frame-h: 280px',
    '.tpl:hover .tpl-prev img',
    'translateY(calc(-100% + var(--tpl-frame-h)))']) {
    assert.ok(css.includes(k), `globals css ${k}`);
  }
  const home = read('app/page.js');
  assert.ok(home.includes('href={`/preview/${t.id}`}'), 'homepage card preview link');
  const preview = read('app/preview/[templateId]/page.js');
  assert.ok(preview.includes('templateDesignDefaults(templateId)'),
    'preview uses template accent for checkout');
});

test('phase37 sidebar footer is compact single row', () => {
  const nav = read('components/DashboardNav.js');
  for (const k of ['sb-user-row', 'sb-avatar', 'sb-wallet-link',
    'compact />', 'মাসিক ৳']) {
    assert.ok(nav.includes(k), `nav ${k}`);
  }
  assert.ok(!nav.includes('sb-support-title'), 'no stacked support block');
  assert.ok(!nav.includes('ওয়ালেট ব্যালেন্স</span>'), 'no stacked wallet rows');
  const css = read('app/dashboard/dashboard.css');
  for (const k of ['.dash-shell .sb-footer {',
    'padding: 9px 12px 10px',
    '.dash-shell .sb-avatar {',
    'width: 30px; height: 30px',
    '.dash-shell .sb-logout-compact {',
    '.dash-shell.sb-collapsed .sb-wallet-line { display: none; }']) {
    assert.ok(css.includes(k), `css ${k}`);
  }
});

test('phase37 owner cleanup: no card subtitle, no preview banner', () => {
  // Design-template cards (ল্যান্ডিং পেজ ১-৬) carry no subtitle line.
  const templates = read('lib/templates.js');
  assert.ok(!templates.includes('সম্পূর্ণ তৈরি ডিজাইন'));
  // Cards render the description only when one exists (no empty gap).
  for (const f of ['app/page.js', 'app/dashboard/pages/new/page.js']) {
    assert.ok(read(f).includes('{t.description && <p>{t.description}</p>}'), f);
  }
  // Template preview opens straight on the page — no demo banner.
  const preview = read('app/preview/[templateId]/page.js');
  assert.ok(!preview.includes('preview-banner'));
  assert.ok(!preview.includes('অর্ডার করা যাবে না'));
  assert.ok(!read('app/globals.css').includes('.preview-banner'));
});
