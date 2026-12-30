// Phase 84 — footer tagline "Crafting Your Sales Funnel" one line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const p84 = css.slice(css.indexOf('Phase 84'));

test('logo tagline never wraps to two lines', () => {
  assert.ok(p84.includes('.mkt-logo small{white-space:nowrap}'));
});

test('footer tagline stays visible one line on small phones', () => {
  assert.ok(p84.includes('.mkt-footer .mkt-logo small{display:block;font-size:11px;white-space:nowrap}'));
});
