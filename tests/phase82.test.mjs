// Phase 82 — footer mobile columns + social hover copy effect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const p82 = css.slice(css.indexOf('Phase 82'), css.indexOf('Phase 83'));

test('mobile footer: brand full width, product beside account', () => {
  assert.ok(p82.includes('@media (max-width:720px)'));
  assert.ok(p82.includes('.mkt-footer-grid{grid-template-columns:1fr 1fr'));
  assert.ok(p82.includes('.mkt-footer-grid>div:first-child{grid-column:1/-1}'));
});

test('social hover: gradient copy rotates out from bottom origin', () => {
  assert.ok(p82.includes('transform-origin:50% 100%'));
  assert.ok(p82.includes('.footer-social:hover .social-bg'));
  assert.ok(p82.includes('transform:rotate(35deg)}'));
  assert.ok(p82.includes('overflow:visible'));
  assert.ok(p82.includes('background:rgba(156,156,156,.466)'));
  assert.ok(p82.includes('backdrop-filter:blur(4px)'));
});
