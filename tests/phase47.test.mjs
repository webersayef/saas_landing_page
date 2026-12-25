import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('payment popup: instructions expand, copy, no TrxID', () => {
  const m = read('components/MfsPay.js');
  assert.match(m, /export function PayPopup/);
  assert.match(m, /Send Money বেছে নিন/);
  assert.match(m, /নম্বর কপি করুন/);
  assert.doesNotMatch(m, /TrxID দেওয়ার দরকার নেই/);
  assert.match(m, /কনফার্ম করুন/);
  assert.doesNotMatch(m, /trxId|TrxID জমা/);
});

test('wallet: recharge + package open popup, amount prefilled', () => {
  const w = read('app/dashboard/wallet/page.js');
  assert.match(w, /রিচার্জ করুন/);
  assert.match(w, /openPopup\(data\.plan\?\.packageId/);
  assert.match(w, /onSelect=\{\(id\) => openPopup\(id\)\}/);
  assert.match(w, /<PayPopup/);
  assert.doesNotMatch(w, /pay-box|pkg-select/);
});
