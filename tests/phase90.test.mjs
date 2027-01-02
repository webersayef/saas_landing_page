// Phase 90 — menu drawer full height (520px cap removed) + smoother items.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const p90 = css.slice(css.indexOf('Phase 90'));

test('open drawer is full height, width unchanged', () => {
  assert.ok(p90.includes('.mkt-mobile-menu.open{max-height:none;height:100dvh}'));
  assert.ok(p90.includes('top:0;bottom:0'));
  assert.ok(!p90.includes('width:80vw'));
});

test('items smoother: ink label, soft card, stagger, reduced motion', () => {
  assert.ok(p90.includes('color:#16240c !important'));
  assert.ok(p90.includes('border-radius:18px'));
  assert.ok(p90.includes('@keyframes mktMenuItemIn'));
  assert.ok(p90.includes('animation-delay:.21s'));
  assert.ok(p90.includes('prefers-reduced-motion'));
});
