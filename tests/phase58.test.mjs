import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fx = readFileSync(new URL('../components/HomeFx.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');

test('reveal can never leave a blank section (2026-12-28 gap fix)', () => {
  // tall feature rows must trigger: threshold 0, not 0.12
  assert.match(fx, /threshold: 0/);
  assert.doesNotMatch(fx, /threshold: 0\.12/);
  // scroll/resize + timed sweeps reveal anything already passed
  assert.match(fx, /addEventListener\('scroll', sweep/);
  assert.match(fx, /setTimeout\(sweep/);
  // CSS failsafe even if JS observer never fires
  assert.match(css, /@keyframes revealFailsafe/);
  assert.match(css, /animation:revealFailsafe/);
});
