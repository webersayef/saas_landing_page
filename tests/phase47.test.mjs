import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('payment popup: package + amount + gateway button, no TrxID', () => {
  const m = read('components/MfsPay.js');
  assert.match(m, /export function PayPopup/);
  // Phase 85: manual method selection/instructions removed from popup
  const popup = m.slice(m.indexOf('export function PayPopup'));
  assert.doesNotMatch(popup, /<MfsPay|নম্বর কপি করুন/);
  assert.doesNotMatch(m, /TrxID দেওয়ার দরকার নেই/);
  assert.match(m, /পেমেন্ট পেজে যান/);
  assert.doesNotMatch(m, /trxId|TrxID জমা/);
});

test('wallet: recharge + package open popup, amount prefilled', () => {
  const w = read('components/WalletPackage.js');
  assert.match(w, /রিচার্জ করুন/);
  assert.match(w, /openPopup\(data\.plan\?\.packageId/);
  assert.match(w, /onSelect=\{\(id\) => openPopup\(id\)\}/);
  assert.match(w, /<PayPopup/);
  assert.doesNotMatch(w, /pay-box|pkg-select/);
});
