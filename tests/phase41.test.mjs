// Phase 41 — slug live check, wallet atomicity, CarryBee/Paperfly,
// My Templates, editor undo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkSlugAvailability, slugCandidates } from '../lib/slug-check.js';
import { pushHistory, undoHistory, redoHistory, HISTORY_CAP } from '../lib/editor-history.js';
import {
  listMyTemplates, makeMyTemplate, addMyTemplate, removeMyTemplate,
  publicMyTemplate, MY_TEMPLATE_CAP,
} from '../lib/my-templates.js';
import {
  buildCarrybeePayload, buildPaperflyPayload, courierConfigured,
} from '../lib/courier.js';
import { COURIER_PROVIDERS } from '../lib/integration-settings.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('slug check: free, taken with suggestions, reserved', async () => {
  const taken = new Set(['hijab', 'hijab-bd']);
  const exists = async (s) => taken.has(s);
  assert.deepEqual(await checkSlugAvailability('new-shop', exists),
    { slug: 'new-shop', available: true, reason: 'ok', suggestions: [] });
  const clash = await checkSlugAvailability('Hijab', exists);
  assert.equal(clash.available, false);
  assert.equal(clash.reason, 'taken');
  assert.ok(clash.suggestions.length >= 3);
  assert.ok(!clash.suggestions.includes('hijab-bd'));
  const reserved = await checkSlugAvailability('www', exists);
  assert.equal(reserved.reason, 'reserved');
  assert.ok(slugCandidates('hijab').length > 3);
  // creation route: no silent suffix except explicit duplicate
  const route = read('app/api/me/[resource]/route.js');
  assert.ok(route.includes("resource === 'slug-check'"));
  assert.ok(route.includes('body.autoSlug'));
  assert.ok(route.includes('slugCheck: check'));
  assert.ok(read('components/SlugCheck.js').includes('/api/me/slug-check'));
  assert.ok(read('app/dashboard/pages/new/page.js').includes('<SlugCheck'));
  assert.ok(read('app/dashboard/pages/[id]/settings/page.js').includes('excludePageId'));
});

test('wallet: RPC first, conditional fallback, SQL idempotent', () => {
  const store = read('lib/store.js');
  assert.ok(store.includes('/rest/v1/rpc/saas_wallet_apply'));
  assert.ok(store.includes('wallet_balance=eq.${user.walletBalance}'));
  assert.ok(store.includes('Roll the balance back'));
  const sql = read('supabase-phase41-wallet.sql');
  assert.ok(sql.includes('create or replace function public.saas_wallet_apply'));
  assert.ok(sql.includes('for update'));
  assert.ok(sql.includes('insufficient balance'));
  assert.ok(sql.includes('grant execute'));
});

test('CarryBee + Paperfly: providers, payloads, configured', () => {
  assert.deepEqual(COURIER_PROVIDERS.map((p) => p.id),
    ['steadfast', 'pathao', 'redx', 'carrybee', 'paperfly']);
  const order = {
    id: 'o1', customerName: 'করিম', phone: '01712345678',
    address: 'ঢাকা', total: 1250, quantity: 2, items: [{ name: 'পাঞ্জাবি' }],
  };
  const cb = buildCarrybeePayload(order, { carrybeeStoreId: '7', note: '' });
  assert.equal(cb.store_id, 7);
  assert.equal(cb.cod_amount, 1250);
  assert.equal(cb.merchant_order_id, 'o1');
  const pf = buildPaperflyPayload(order, { paperflyStoreName: 'My Shop' });
  assert.equal(pf.merchantOrderReference, 'o1');
  assert.equal(pf.packagePrice, 1250);
  assert.equal(courierConfigured({
    carrybeeClientId: 'a', carrybeeClientSecret: 'b',
    carrybeeClientContext: 'c', carrybeeStoreId: '7',
  }, 'carrybee'), true);
  assert.equal(courierConfigured({ carrybeeClientId: 'a' }, 'carrybee'), false);
  assert.equal(courierConfigured({
    paperflyUsername: 'u', paperflyPassword: 'p', paperflyKey: 'k',
  }, 'paperfly'), true);
  const page = read('app/dashboard/courier/page.js');
  assert.ok(page.includes("tab === 'carrybee'") && page.includes("tab === 'paperfly'"));
  assert.ok(page.includes('যাচাই হয়নি'));
});

test('my templates: save, cap, remove, public shape', () => {
  const page = {
    title: 'মধু পেজ', templateId: 'tpl-honey',
    sections: [{ type: 'hero', data: { headline: 'মধু' } }, { type: 'bogus', data: {} }],
    design: null,
  };
  const tpl = makeMyTemplate({ id: 't1', name: '', page });
  assert.equal(tpl.name, 'মধু পেজ');
  assert.equal(tpl.sections.length, 1); // bogus sanitised out
  const user = { modules: {} };
  const next = addMyTemplate(user, tpl);
  assert.equal(next.length, 1);
  assert.equal(publicMyTemplate(tpl).sectionCount, 1);
  assert.equal(listMyTemplates({ modules: { myTemplates: next } }).length, 1);
  assert.equal(removeMyTemplate({ modules: { myTemplates: next } }, 't1').length, 0);
  assert.equal(removeMyTemplate({ modules: { myTemplates: next } }, 'nope'), null);
  const full = { modules: { myTemplates: Array.from({ length: MY_TEMPLATE_CAP }, (_, i) => ({ id: String(i), name: 'x' })) } };
  assert.equal(addMyTemplate(full, tpl), null);
  const route = read('app/api/me/[resource]/route.js');
  assert.ok(route.includes("resource === 'my-templates'"));
  assert.ok(route.includes('body.myTemplateId'));
  assert.ok(read('app/dashboard/pages/page.js').includes('টেমপ্লেট হিসেবে সেভ'));
  assert.ok(read('app/dashboard/pages/new/page.js').includes('আমার টেমপ্লেট'));
});

test('editor history: push cap, undo, redo', () => {
  let past = [];
  for (let i = 0; i < HISTORY_CAP + 5; i++) past = pushHistory(past, { n: i });
  assert.equal(past.length, HISTORY_CAP);
  past = pushHistory(past, past[past.length - 1]); // dupe ignored
  assert.equal(past.length, HISTORY_CAP);
  const u = undoHistory([{ n: 1 }, { n: 2 }], [], { n: 3 });
  assert.equal(u.apply.n, 2);
  assert.deepEqual(u.future, [{ n: 3 }]);
  const r = redoHistory(u.past, u.future, u.apply);
  assert.equal(r.apply.n, 3);
  assert.equal(undoHistory([], [], { n: 1 }), null);
  const editor = read('app/dashboard/pages/[id]/edit/page.js');
  assert.ok(editor.includes('editor-undo-btn'));
  assert.ok(editor.includes("k === 'z'"));
});
