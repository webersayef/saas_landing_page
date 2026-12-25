import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  piprapayConfig, piprapayOrigin, buildCreateBody, createPipraPayCheckout,
  verifyPipraPay, paymentDecision,
} from '../lib/piprapay.js';

test('env gate: disabled without full env', () => {
  assert.equal(piprapayConfig({}).enabled, false);
  assert.equal(piprapayConfig({ PIPRAPAY_ENABLED: 'true' }).enabled, false);
  assert.equal(piprapayConfig({
    PIPRAPAY_ENABLED: 'true', PIPRAPAY_BASE_URL: 'https://pay.funnelbd.com/',
    PIPRAPAY_API_KEY: 'k',
  }).enabled, true);
});

test('create body: metadata JSON string, return/webhook urls', () => {
  const b = buildCreateBody({
    user: { name: 'A', email: 'a@b.c', whatsapp: '01741783703' },
    amount: 299, metadata: { paymentId: 'p1' }, origin: 'https://funnelbd.com',
  });
  assert.equal(typeof b.metadata, 'string');
  assert.equal(JSON.parse(b.metadata).paymentId, 'p1');
  assert.match(b.webhook_url, /piprapay\/webhook$/);
  assert.equal(b.amount, '299');
});

test('whitelist: www origin forced to apex return/webhook urls', () => {
  // Panel whitelists only funnelbd.com (it strips www on add), but
  // the dashboard runs on www — create body must use apex URLs.
  const b = buildCreateBody({
    user: { name: 'A', email: 'a@b.c', whatsapp: '01741783703' },
    amount: 10, metadata: { paymentId: 'p2' },
    origin: 'https://www.funnelbd.com',
  });
  assert.equal(b.return_url,
    'https://funnelbd.com/api/payments/piprapay/return');
  assert.equal(b.webhook_url,
    'https://funnelbd.com/api/payments/piprapay/webhook');
  assert.equal(piprapayOrigin('https://funnelbd.com'), 'https://funnelbd.com');
  assert.equal(piprapayOrigin('http://localhost:3000'), 'http://localhost:3000');
  assert.equal(piprapayOrigin(''), 'https://funnelbd.com');
  assert.equal(piprapayOrigin('not a url'), 'https://funnelbd.com');
});

test('create+verify with mocked fetch, api key header', async () => {
  const cfg = { base: 'https://pay.funnelbd.com', key: 'secret' };
  const calls = [];
  const fake = async (url, opts) => {
    calls.push([url, opts]);
    return { ok: true, json: async () => (url.includes('checkout')
      ? { pp_id: 'PP1', pp_url: 'https://pay.funnelbd.com/checkout/PP1' }
      : { status: 'completed', amount: '299', transaction_id: 'TX1', gateway: 'bKash', metadata: '{"paymentId":"p1"}' }) };
  };
  const c = await createPipraPayCheckout(cfg, {
    user: { email: 'a@b.c' }, amount: 299, metadata: {},
    origin: 'https://www.funnelbd.com',
  }, fake);
  assert.equal(c.ppId, 'PP1');
  const sent = JSON.parse(calls[0][1].body);
  assert.equal(sent.return_url,
    'https://funnelbd.com/api/payments/piprapay/return');
  assert.equal(sent.webhook_url,
    'https://funnelbd.com/api/payments/piprapay/webhook');
  assert.equal(calls[0][1].headers['MHS-PIPRAPAY-API-KEY'], 'secret');
  const v = await verifyPipraPay(cfg, 'PP1', fake);
  assert.equal(v.status, 'completed');
  assert.equal(v.metadata.paymentId, 'p1');
});

test('nested PipraPay error surfaced; mobile fallback for old accounts', async () => {
  const cfg = { base: 'https://pay.funnelbd.com', key: 'k' };
  const fake = async () => ({ ok: false, status: 400, json: async () => ({
    error: { code: 'INVALID_URL', message: 'Return URL not whitelisted' },
  }) });
  await assert.rejects(createPipraPayCheckout(cfg, {
    user: { email: 'a@b.c' }, amount: 10, metadata: {},
    origin: 'https://www.funnelbd.com',
  }, fake), /not whitelisted/);
  const b = buildCreateBody({
    user: { email: 'a@b.c' }, amount: 10, metadata: {},
    origin: 'https://www.funnelbd.com',
  });
  assert.ok(b.mobile_number.length >= 11);
});

test('decision: credit only completed+exact, idempotent otherwise', () => {
  const rec = { status: 'pending', price: 299 };
  assert.equal(paymentDecision(rec, { status: 'completed', amount: 299 }), 'credit');
  assert.equal(paymentDecision(rec, { status: 'completed', amount: 200 }), 'amount-mismatch');
  assert.equal(paymentDecision(rec, { status: 'pending', amount: 299 }), 'pending');
  assert.equal(paymentDecision({ ...rec, status: 'approved' },
    { status: 'completed', amount: 299 }), 'already');
});

test('wallet UI: MFS logos, auto gateway only', () => {
  const ui = fs.readFileSync(new URL('../components/MfsPay.js', import.meta.url), 'utf8');
  for (const m of ['bKash', 'Nagad', 'Rocket']) assert.ok(ui.includes(m), m);
  assert.ok(ui.includes('নম্বর কপি করুন')); // phase47 popup instructions
  assert.ok(ui.includes('MfsLogo'));
  const wallet = fs.readFileSync(new URL('../app/dashboard/wallet/page.js', import.meta.url), 'utf8');
  assert.ok(wallet.includes('PayPopup'));
  assert.ok(ui.includes('কনফার্ম করুন'));
  assert.ok(!wallet.includes('TrxID')); // auto gateway only in UI
});

test('real MFS logos packed, card brands excluded', async () => {
  const { MFS_LOGOS } = await import('../lib/mfs-logos-data.js');
  assert.deepEqual(Object.keys(MFS_LOGOS).sort(), ['Nagad', 'Rocket', 'bKash']);
  for (const v of Object.values(MFS_LOGOS)) assert.ok(v.startsWith('data:image/webp;base64,'));
});
