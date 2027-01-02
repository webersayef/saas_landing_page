import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('phase85 popup: no manual method selection, gateway button only', () => {
  const m = read('components/MfsPay.js');
  const popup = m.slice(m.indexOf('export function PayPopup'));
  assert.doesNotMatch(popup, /<MfsPay/);
  assert.doesNotMatch(popup, /নম্বর কপি করুন|Send Money বেছে নিন/);
  assert.match(popup, /পেমেন্ট পেজে যান/);
  assert.match(popup, /pay-pop-pkg/);
  assert.match(popup, /pay-pop-amount/);
});
