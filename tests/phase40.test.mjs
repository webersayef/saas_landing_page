// Phase 40 — owner demo-template manager, neutral preview button,
// social icon links, line-only delete, demo preview orders.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  defaultDemoTemplates, cleanDemoTemplates, effectiveDemoTemplates,
  visibleDemoTemplates, demoPreviewHref,
} from '../lib/demo-templates.js';
import { pruneDemoOrders, cleanDemoOrder, DEMO_ORDER_TTL_MS } from '../lib/demo-orders.js';
import {
  clearElementField, cleanSocialLinks, cleanDeletedFields,
} from '../lib/section-styles.js';
import { renderDesign } from '../lib/design-render.js';
import { sanitizeSections } from '../lib/page-sections.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('demo templates: fallback six, owner list wins, hidden filtered', () => {
  assert.equal(defaultDemoTemplates().length, 6);
  assert.equal(effectiveDemoTemplates(null).length, 6);
  assert.equal(effectiveDemoTemplates([{ templateId: 'nope' }]).length, 6);
  const custom = cleanDemoTemplates([
    { templateId: 'tpl-attar', name: 'আমার আতর', photoUrl: 'https://x.test/a.jpg', sort: 2 },
    { templateId: 'tpl-honey', name: 'মধু', visible: false, sort: 1 },
    { templateId: 'bad-id', name: 'x' },
  ]);
  assert.equal(custom.length, 2);
  assert.equal(custom[0].name, 'মধু'); // sorted
  assert.equal(visibleDemoTemplates(custom).length, 1);
  assert.equal(demoPreviewHref(custom[1]), '/preview/tpl-attar');
  assert.equal(cleanDemoTemplates([{ templateId: 'tpl-honey', photoUrl: 'javascript:alert(1)' }])[0].photoUrl,
    '/api/img/template-thumbs/tpl-honey.jpg?v=4');
});

test('demo orders: flagged, pruned after 24h, capped', () => {
  const now = Date.now();
  const fresh = cleanDemoOrder({ id: '1', templateId: 'tpl-honey', total: 100, createdAt: new Date(now).toISOString() });
  assert.equal(fresh.demo, true);
  const old = { ...fresh, id: '2', createdAt: new Date(now - DEMO_ORDER_TTL_MS - 1).toISOString() };
  assert.deepEqual(pruneDemoOrders([old, fresh], now).map((o) => o.id), ['1']);
});

test('line delete: list item, design field, social icon — section stays', () => {
  const sections = [
    { type: 'benefits', data: { title: 'T', items: ['a', 'b', 'c'] } },
    { type: 'design', data: { designId: 'footer-2', fields: { f1: 'Brand' }, socialLinks: { facebook: 'https://facebook.com/x' } } },
  ];
  let out = clearElementField(sections, 0, 'items:1');
  assert.equal(out.length, 2);
  assert.deepEqual(out[0].data.items, ['a', 'c']);
  out = clearElementField(sections, 1, 'f1');
  assert.equal(out[1].data.fields.f1, '');
  assert.ok(out[1].data.deleted.includes('f1'));
  out = clearElementField(sections, 1, 'social:facebook');
  assert.ok(out[1].data.deleted.includes('social:facebook'));
  assert.equal(out[1].data.socialLinks.facebook, undefined);
});

test('social links render + deleted icon/line hidden in design html', () => {
  const { html } = renderDesign({
    designId: 'footer-2',
    fields: { f1: 'Brand' },
    socialLinks: { facebook: 'https://facebook.com/myshop', youtube: 'javascript:bad' },
    deleted: ['social:messenger', 'f1'],
  }, 't1', { annotate: true });
  assert.ok(html.includes('href="https://facebook.com/myshop"'));
  assert.ok(!html.includes('javascript:bad'));
  assert.ok(html.includes('data-ws-field="social:facebook"'));
  assert.ok(html.includes('data-ws-deleted="f1"'));
  assert.ok(html.includes('data-ws-deleted-social'));
  assert.deepEqual(cleanSocialLinks({ facebook: 'https://f.com', evil: 'https://e.com' }),
    { facebook: 'https://f.com' });
  assert.deepEqual(cleanDeletedFields(['f1', 'social:youtube', 'bad key!']), ['f1', 'social:youtube']);
});

test('sanitize keeps socialLinks/deleted through save', () => {
  const out = sanitizeSections([{
    type: 'design',
    data: {
      designId: 'footer-2', fields: {},
      socialLinks: { facebook: 'https://facebook.com/x' },
      deleted: ['f2', 'social:youtube'],
    },
  }]);
  assert.equal(out[0].data.socialLinks.facebook, 'https://facebook.com/x');
  assert.deepEqual(out[0].data.deleted, ['f2', 'social:youtube']);
});

test('wiring: super manager, neutral preview btn, demo order flow', () => {
  const superPage = read('app/super/page.js');
  assert.ok(superPage.includes('হোমপেজ ডেমো টেমপ্লেট'));
  assert.ok(superPage.includes('/api/super/upload'));
  assert.ok(superPage.includes('ডেমো অর্ডার'));
  const globals = read('app/globals.css');
  assert.ok(/\.tpl-preview-btn \{[^}]*background:#fff/.test(globals));
  assert.ok(globals.includes('.tpl-preview-btn:hover'));
  const dash = read('app/dashboard/dashboard.css');
  assert.ok(/\.tpl-preview-btn \{[^}]*background: #fff/.test(dash));
  assert.ok(read('app/api/public/demo-order/route.js').includes('addDemoOrder'));
  assert.ok(read('app/preview/[templateId]/page.js').includes('demoTemplateId'));
  assert.ok(fs.existsSync(new URL('../app/preview/[templateId]/thank-you/page.js', import.meta.url)));
  assert.ok(read('app/api/cron/billing/route.js').includes('pruneDemoOrdersNow'));
  assert.ok(read('app/page.js').includes('demoTemplates'));
  assert.ok(read('app/dashboard/pages/new/page.js').includes('/api/public/demo-templates'));
});
