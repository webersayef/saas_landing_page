// Phase 29 — editor/settings restructure: page list actions,
// per-page সেটিংস (product/domain/delivery/URL/checkout form, one
// Save), design-only editor with Publish, General+Style panel
// (link, desktop/mobile font size, margin/padding), checkout
// custom fields end to end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cleanPageSettings, getPageSettings, applyProductOptions,
  selectionViolation, validateCheckoutSubmission,
  DEFAULT_CHECKOUT_FIELDS,
} from '../lib/page-settings.js';
import { cleanPageDesign } from '../lib/page-design.js';
import { isEditorDirty, canPublish } from '../lib/editor-publish.js';
import {
  cleanFieldStyle, cleanFieldLink, cleanFieldLinks,
  fieldStyleCss, fieldStyleObject, fieldStyleAttrs,
} from '../lib/section-styles.js';
import { sanitizeSections } from '../lib/page-sections.js';
import { sanitizeDesignData, DESIGN_TEMPLATES } from '../lib/design-library.js';
import { renderDesign } from '../lib/design-render.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('page settings: defaults keep the classic checkout', () => {
  const s = getPageSettings(null);
  assert.equal(s.selectionMode, 'multiple');
  assert.deepEqual(s.variationOffIds, []);
  assert.deepEqual(s.checkoutFields, DEFAULT_CHECKOUT_FIELDS);
  assert.deepEqual(
    getPageSettings({ design: { font: 'galada' } }).checkoutFields,
    DEFAULT_CHECKOUT_FIELDS);
});

test('page settings sanitiser: fields, toggles, reorder, junk', () => {
  const s = cleanPageSettings({
    selectionMode: 'single',
    variationOffIds: ['p1', 'p1', '', 42],
    checkoutFields: [
      { id: 'phone', label: 'ফোন নম্বর', placeholder: '01…', enabled: true, required: false },
      { id: 'field-x', label: 'জেলা', placeholder: 'জেলার নাম', enabled: true, required: true },
      { id: 'field-x', label: 'ডুপ্লিকেট' },
      { id: 'bad id!', label: 'খারাপ' },
      { id: 'field-y', label: '' },
      'junk',
    ],
  });
  assert.equal(s.selectionMode, 'single');
  assert.deepEqual(s.variationOffIds, ['p1', '42']);
  // Order kept, duplicates/junk dropped, missing built-ins re-added.
  assert.deepEqual(s.checkoutFields.map((f) => f.id),
    ['phone', 'field-x', 'name', 'address']);
  assert.equal(s.checkoutFields[0].label, 'ফোন নম্বর');
  assert.equal(s.checkoutFields[0].required, false);
  assert.equal(s.checkoutFields[1].required, true);
  assert.equal(cleanPageSettings({ selectionMode: 'evil' }).selectionMode, 'multiple');
});

test('pageSettings survives cleanPageDesign; absent stays absent', () => {
  const withSettings = cleanPageDesign({
    font: 'galada',
    pageSettings: { selectionMode: 'single', checkoutFields: [] },
  });
  assert.equal(withSettings.font, 'galada');
  assert.equal(withSettings.pageSettings.selectionMode, 'single');
  assert.equal(withSettings.pageSettings.checkoutFields.length, 3);
  assert.ok(!('pageSettings' in cleanPageDesign({ font: 'galada' })));
  assert.ok(!('pageSettings' in cleanPageDesign(null)));
});

test('checkout submission: required, custom snapshot, disabled fields', () => {
  const settings = cleanPageSettings({
    checkoutFields: [
      { id: 'name', label: 'নাম', enabled: true, required: true },
      { id: 'phone', label: 'ফোন', enabled: true, required: true },
      { id: 'address', label: 'ঠিকানা', enabled: false, required: true },
      { id: 'field-district', label: 'জেলা', enabled: true, required: true },
      { id: 'field-note', label: 'নোট', enabled: true, required: false },
    ],
  });
  // Missing required custom field → Bangla error naming the label.
  const missing = validateCheckoutSubmission(settings, {
    customerName: 'রহিম', phone: '01712345678', address: 'ঢাকা', customFields: {},
  });
  assert.equal(missing.ok, false);
  assert.ok(missing.error.includes('জেলা'));
  // Disabled address is ignored even though required; label snapshot
  // comes from config, unknown custom ids are dropped.
  const ok = validateCheckoutSubmission(settings, {
    customerName: ' রহিম ', phone: '01712345678', address: 'ঢাকা',
    customFields: { 'field-district': 'কুমিল্লা', evil: 'x' },
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.customerName, 'রহিম');
  assert.equal(ok.address, '');
  assert.deepEqual(ok.customFields,
    [{ id: 'field-district', label: 'জেলা', value: 'কুমিল্লা' }]);
  // Default page: classic required trio.
  const dflt = validateCheckoutSubmission(getPageSettings(null), {
    customerName: '', phone: '', address: '',
  });
  assert.equal(dflt.ok, false);
});

test('product options: variation off strips variants, single mode gate', () => {
  const products = [
    { id: 'p1', variants: [{ name: 'সাইজ', options: [{ label: 'L' }] }] },
    { id: 'p2', variants: [{ name: 'রঙ', options: [{ label: 'লাল' }] }] },
  ];
  const out = applyProductOptions(products, { variationOffIds: ['p1'] });
  assert.deepEqual(out[0].variants, []);
  assert.equal(out[1].variants.length, 1);
  assert.equal(products[0].variants.length, 1, 'input not mutated');
  assert.equal(selectionViolation({ selectionMode: 'single' },
    [{ productId: 'p1' }, { productId: 'p2' }]), 'শুধু একটি প্রোডাক্ট বাছুন।');
  assert.equal(selectionViolation({ selectionMode: 'single' },
    [{ productId: 'p1' }, { productId: 'p1' }]), null);
  assert.equal(selectionViolation({ selectionMode: 'multiple' },
    [{ productId: 'p1' }, { productId: 'p2' }]), null);
});

test('publish state: disabled until change, enables, disables after', () => {
  const saved = JSON.stringify({ sections: [{ type: 'hero' }], design: { font: 'x' } });
  assert.equal(isEditorDirty({ sections: [{ type: 'hero' }], design: { font: 'x' } }, saved), false);
  assert.equal(isEditorDirty({ sections: [{ type: 'hero' }], design: { font: 'y' } }, saved), true);
  assert.equal(isEditorDirty({ sections: [] }, null), false, 'loading is not dirty');
  assert.equal(canPublish({ dirty: false, saving: false }), false);
  assert.equal(canPublish({ dirty: true, saving: false }), true);
  assert.equal(canPublish({ dirty: true, saving: true }), false);
});

test('field styles: mobile size, margin/padding, link whitelist', () => {
  assert.deepEqual(
    cleanFieldStyle({ fontSize: 30, fontSizeMobile: 20, marginTop: 10, paddingLeft: -5, marginBottom: 999 }),
    { fontSize: 30, fontSizeMobile: 20, marginTop: 10 });
  const css = fieldStyleCss({ fontSize: 30, fontSizeMobile: 20, marginTop: 10, paddingLeft: 4 });
  assert.ok(css.includes('--ws-fs-d:30px') && css.includes('--ws-fs-m:20px'));
  assert.ok(css.includes('margin-top:10px') && css.includes('padding-left:4px'));
  assert.ok(!css.includes('font-size:'), 'responsive size rides in variables');
  assert.equal(fieldStyleCss({ fontSize: 30 }), 'font-size:30px');
  assert.deepEqual(fieldStyleAttrs({ fontSizeMobile: 20 }), { 'data-ws-fs': '' });
  assert.deepEqual(fieldStyleAttrs({ fontSize: 30 }), {});
  assert.equal(fieldStyleObject({ fontSizeMobile: 20 })['--ws-fs-m'], '20px');
  assert.equal(cleanFieldLink('https://example.com/x'), 'https://example.com/x');
  assert.equal(cleanFieldLink('#order'), '#order');
  assert.equal(cleanFieldLink('tel:01712345678'), 'tel:01712345678');
  assert.equal(cleanFieldLink('javascript:alert(1)'), '');
  assert.equal(cleanFieldLink('data:text/html,x'), '');
  assert.deepEqual(cleanFieldLinks({ headline: 'https://a.b', 'bad key': 'https://a.b', text: 'javascript:x' }),
    { headline: 'https://a.b' });
});

test('links survive section sanitising and render as anchors', () => {
  const [classic] = sanitizeSections([
    { type: 'hero', data: { headline: 'x', links: { headline: 'https://a.b', subtext: 'javascript:x' } } },
  ]);
  assert.deepEqual(classic.data.links, { headline: 'https://a.b' });
  const tpl = DESIGN_TEMPLATES[0];
  const data = sanitizeDesignData({
    designId: tpl.sections[0], fields: {},
    links: { f1: 'https://example.com' },
    styles: { f1: { fontSize: 40, fontSizeMobile: 24 } },
  });
  assert.deepEqual(data.links, { f1: 'https://example.com' });
  const rendered = renderDesign(data, 's0');
  assert.ok(rendered.html.includes('<a href="https://example.com"'), 'design text becomes link');
  assert.ok(rendered.html.includes('data-ws-fs'), 'responsive marker rendered');
  assert.ok(rendered.html.includes('--ws-fs-m:24px'));
});

test('structure: list actions, settings tabs, one save, design-only editor', () => {
  const list = read('app/dashboard/pages/page.js');
  const actions = list.slice(list.indexOf('product-actions'));
  const order = ['এডিট করুন', 'ডুপ্লিকেট', 'মুছুন', 'সেটিংস']
    .map((l) => actions.indexOf(l));
  assert.ok(order.every((v, i) => i === 0 || v > order[i - 1]),
    'actions in owner order: edit | duplicate | delete | settings');
  assert.ok(list.includes('target="_blank"'), 'edit opens new tab');

  const settings = read('app/dashboard/pages/[id]/settings/page.js');
  for (const label of ['প্রোডাক্ট', 'ডোমেইন কানেক্ট', 'ডেলিভারি চার্জ', 'URL', 'চেকআউট ফর্ম']) {
    assert.ok(settings.includes(label), `settings tab ${label}`);
  }
  assert.equal((settings.match(/সেভ করুন/g) || []).length, 1, 'ONE single Save button');
  assert.ok(settings.includes('CheckoutFieldsCard'), 'checkout builder');
  assert.ok(settings.includes('নতুন ফিল্ড যোগ করুন'), 'add custom field');
  assert.ok(settings.includes('pageSettings: settings'), 'settings persist in design jsonb');

  const editor = read('app/dashboard/pages/[id]/edit/page.js');
  for (const gone of ['AttachCard', 'DeliveryCard', 'DomainCard', 'pageform-tabs']) {
    assert.ok(!editor.includes(gone), `editor has no ${gone}`);
  }
  assert.ok(editor.includes('editor-publish-btn'), 'publish at top');
  assert.ok(editor.includes('disabled={!canPublish({ dirty, saving })}'),
    'publish disabled until change');
  assert.ok(editor.includes('editor-preview-btn'), 'preview icon beside publish');
  assert.ok(editor.includes('জেনারেল') && editor.includes('স্টাইল'), 'general/style tabs');
  assert.ok(editor.includes('লিংক (URL)'), 'link field in general tab');
  assert.ok(editor.includes('ফন্ট সাইজ — ডেস্কটপ') && editor.includes('ফন্ট সাইজ — মোবাইল'),
    'separate desktop/mobile font size');
  assert.ok(editor.includes("spaceRow('মার্জিন'") && editor.includes("spaceRow('প্যাডিং'"),
    'margin/padding controls');
});

test('checkout wiring: form fields, server validation, order storage', () => {
  const form = read('components/OrderForm.js');
  assert.ok(form.includes('checkoutFields.map'), 'form renders configured fields');
  assert.ok(form.includes('customFields: custom'), 'custom values submitted');
  assert.ok(form.includes('co2-radio') && form.includes('aria-pressed'),
    'Phase 32 card pick with radio dot (single mode unpicks rest)');
  const order = read('app/api/public/order/route.js');
  assert.ok(order.includes('validateCheckoutSubmission'), 'server-side field validation');
  assert.ok(order.includes('customFields: submission.customFields'), 'values saved with order');
  assert.ok(order.includes('selectionViolation'), 'single-mode server gate');
  const detail = read('app/dashboard/orders/[id]/page.js');
  assert.ok(detail.includes('o.customFields'), 'order detail shows custom values');
  const sql = read('supabase-saas-setup.sql');
  assert.ok(sql.includes('add column if not exists custom_fields jsonb'),
    'idempotent SQL for custom_fields');
  const api = read('app/api/me/[resource]/route.js');
  assert.ok(api.includes('RESERVED_SUBDOMAINS'), 'slug setting guards reserved names');
});
