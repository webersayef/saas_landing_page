// Phase 29b — owner corrections: no redundant "নতুন ট্যাবে" preview
// link in editor (eye icon beside Publish previews), +/folder
// add-section bars inside the live canvas, gear-icon settings
// button in the page list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const edit = read('app/dashboard/pages/[id]/edit/page.js');
const list = read('app/dashboard/pages/page.js');
const css = read('app/dashboard/dashboard.css');

test('editor: redundant new-tab preview link removed', () => {
  assert.ok(!edit.includes('নতুন ট্যাবে ↗'));
});

test('editor: add-section bar inside live canvas (Phase 29c: bottom only)', () => {
  assert.ok(edit.includes('ws-canvas-bottom-add'));
  assert.ok(edit.includes("closest?.('.insert-bar-canvas, .ws-sec-toolbar, .ws-navigator')"));
  assert.ok(css.includes('.insert-bar-canvas'));
});

test('page list: settings is a gear icon, not a text button', () => {
  assert.ok(list.includes('gear-btn'));
  assert.ok(list.includes('aria-label="সেটিংস"'));
  assert.ok(!list.includes('>সেটিংস</Link>'));
});
