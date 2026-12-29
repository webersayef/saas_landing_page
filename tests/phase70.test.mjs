import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../app/dashboard/dashboard.css', import.meta.url), 'utf8');
const p70 = css.slice(css.indexOf('Phase 70'));
test('part2 lists: no purple/blue leftovers in list overrides', () => {
  assert.ok(p70.length > 500);
  assert.doesNotMatch(p70, /#8b5cf6|#2271b1|#241f3d|#5b4a9e|#eef2ff|#e0e7ff/);
});
test('part2 lists: white-on-white add/danger, lime plus + subscription', () => {
  assert.match(p70, /\.main-add-btn span \{ background: var\(--brand-grad\); color: #071300; \}/);
  assert.match(p70, /\.subscription-btn \{\n  background: var\(--brand-grad\); color: #071300;/);
  assert.match(p70, /\.danger-btn, \.dash-shell \.btn\.danger \{\n  background: #fff; color: var\(--d-danger-text\); border-color: transparent;/);
});
test('part2 lists: status select quiet left accent, chips borderless soft', () => {
  assert.match(p70, /\.status-select\.st-on_hold \{ border-color: transparent; border-left-color: #b9c2ab; \}/);
  assert.match(p70, /\.chip-ok \{ background: rgba\(162,246,2,\.18\); border-color: transparent;/);
  assert.match(p70, /--d-hover-row: #fbfdf7;/);
});
