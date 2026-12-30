// Phase 77 — hero correction: no price background, lighter phrase
// background, 3 minimal hero buttons colorful only on hover/touch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const p77 = css.slice(css.indexOf('Phase 77'));

test('hero price has no background in light or dark', () => {
  assert.ok(p77.includes('.mkt-hero h1 .hero-price{background:none'));
  assert.ok(p77.includes('.mkt[data-theme="dark"] .mkt-hero h1 .hero-price{background:none'));
  assert.ok(p77.includes('.hero-price::after{content:none'));
});

test('landing-page phrase background is light, not deep gradient', () => {
  assert.ok(p77.includes('.mkt-hero h1 .grad{background:linear-gradient(92deg,#efffC6,#dcf7a8)'));
  assert.ok(!p77.includes('.grad{background:var(--grad)'));
});

test('3 hero buttons one minimal style, colorful on hover/touch/focus', () => {
  assert.ok(p77.includes('.mkt .mkt-hero-btns .btn,.mkt .mkt-hero-btns .btn.secondary,.mkt .mkt-hero-btns .btn.dark'));
  assert.ok(p77.includes('background:#fff;color:#0b1603'));
  assert.ok(p77.includes('.mkt .mkt-hero-btns .btn:hover,.mkt .mkt-hero-btns .btn:active,.mkt .mkt-hero-btns .btn:focus-visible'));
  assert.ok(p77.includes('background:var(--grad);color:#071300'));
});
