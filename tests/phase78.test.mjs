// Phase 78 — hero buttons premium effect: gradient border glow,
// shine sweep, hover colorful + lift, minimal white base.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const p78 = css.slice(css.indexOf('Phase 78'));

test('minimal white base with animated lime gradient border', () => {
  assert.ok(p78.includes('linear-gradient(180deg,#ffffff 0%,#fbfff2 55%,#f2ffd9 100%) padding-box'));
  assert.ok(p78.includes('border-box'));
  assert.ok(p78.includes('animation:heroBtnBorder 7s'));
  assert.ok(p78.includes('@keyframes heroBtnBorder'));
});

test('staggered shine sweep + bottom glow line', () => {
  assert.ok(p78.includes('@keyframes heroBtnShine'));
  assert.ok(p78.includes('.btn:nth-child(2)::before{animation-delay:1.6s}'));
  assert.ok(p78.includes('.btn:nth-child(3)::before{animation-delay:3.2s}'));
  assert.ok(p78.includes('.mkt .mkt-hero-btns .btn::after'));
});

test('hover/touch colorful with lift and glow, reduced motion off', () => {
  assert.ok(p78.includes('.mkt .mkt-hero-btns .btn:hover,.mkt .mkt-hero-btns .btn:active'));
  assert.ok(p78.includes('background:var(--grad);color:#071300'));
  assert.ok(p78.includes('transform:translateY(-3px) scale(1.02)'));
  assert.ok(p78.includes('@media (prefers-reduced-motion:reduce)'));
});
