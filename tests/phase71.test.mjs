import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/dashboard/dashboard.css', import.meta.url), 'utf8');
const nav = readFileSync(new URL('../components/DashboardNav.js', import.meta.url), 'utf8');
const p71 = css.slice(css.indexOf('Phase 71'));
test('new part3: colourful where needed, white elsewhere', () => {
  assert.match(p71, /\.co-subtab\.active \{ background: var\(--brand-grad\); color: #071300;/);
  assert.match(p71, /\.editor-publish-btn, \.dash-shell \.editor-save-btn/);
  assert.match(p71, /\.pay-pop-head \{ background: linear-gradient\(120deg,#07130a/);
  assert.match(p71, /\.mfs-card\.on \{ border-color: var\(--mfs\);/);
  assert.doesNotMatch(p71, /#7c3aed|#c026d3|#8b5cf6/);
});
test('old variant: gradient places lime gradient, light places light lime', () => {
  assert.match(p71, /\.design-old \.page-title[\s\S]*?linear-gradient\(120deg,#2f6d00,#65d600 60%,#a2f602\)/);
  assert.match(p71, /\.design-old \.sb-link\.active/);
  assert.match(p71, /\.design-old \.status-select\.st-on_hold \{ border-color: #a2f602; \}/);
});
test('design switch defaults new, ?design=old persisted', () => {
  assert.match(nav, /useState\('new'\)/);
  assert.match(nav, /dash-design-v2/);
  assert.doesNotMatch(nav, /localStorage\.(?:getItem|setItem)\('dash-design'\)/);
  assert.match(nav, /design-\$\{design\}/);
});
