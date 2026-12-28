// Phase 56: product save must never break when slug/category/brand
// columns are missing in the live DB (SQL pending). Fake PostgREST
// rejects those columns like real PostgREST (PGRST204); the store
// must retry without them and keep the values in variants JSON.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const rows = [];
const MISSING = ['slug', 'category', 'brand'];
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://fake');
  res.setHeader('Content-Type', 'application/json');
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const data = body ? JSON.parse(body) : null;
    if (data) {
      const bad = MISSING.find((k) => k in data);
      if (bad) {
        res.statusCode = 400;
        return res.end(JSON.stringify({
          code: 'PGRST204',
          message: `Could not find the '${bad}' column of 'saas_products' in the schema cache`,
        }));
      }
    }
    const match = (r) => [...url.searchParams.entries()].every(([k, v]) =>
      String(r[k] ?? '') === v.replace(/^eq\./, ''));
    if (req.method === 'GET') return res.end(JSON.stringify(rows.filter(match)));
    if (req.method === 'POST') {
      const row = { created_at: new Date().toISOString(), ...data };
      rows.push(row); res.statusCode = 201;
      return res.end(JSON.stringify([row]));
    }
    if (req.method === 'PATCH') {
      const hit = rows.filter(match);
      hit.forEach((r) => Object.assign(r, data));
      return res.end(JSON.stringify(hit));
    }
    res.statusCode = 405; return res.end('[]');
  });
});

let store;
before(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  process.env.SUPABASE_URL = `http://127.0.0.1:${server.address().port}`;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake';
  store = await import('../lib/store.js');
});
after(() => server.close());

test('create survives missing columns, meta round-trips via JSON', async () => {
  const p = await store.createProduct({
    userId: 'u1', name: 'মধু', slug: 'honey-nut', category: 'খাবার',
    brand: 'Oraimo', price: 500,
    variants: [{ name: 'সাইজ', options: [{ label: '500g', price_delta: 0, sku: '' }] }],
  });
  assert.equal(p.slug, 'honey-nut');
  assert.equal(p.category, 'খাবার');
  assert.equal(p.brand, 'Oraimo');
  assert.equal(p.variants.length, 1); // meta stripped from variants
  const listed = await store.listProductsByUser('u1');
  assert.equal(listed[0].slug, 'honey-nut');
  assert.equal(listed[0].variants.length, 1);
});

test('update survives missing columns and merges meta', async () => {
  const [p] = await store.listProductsByUser('u1');
  const up = await store.updateProductForUser(p.id, 'u1', {
    name: 'মধু ২', slug: 'honey-2', category: 'নতুন', brand: 'B2', price: 600,
    variants: [],
  });
  assert.equal(up.slug, 'honey-2');
  assert.equal(up.category, 'নতুন');
  assert.equal(up.brand, 'B2');
  assert.equal(up.price, 600);
  // variants-only patch keeps meta
  const up2 = await store.updateProductForUser(p.id, 'u1', {
    variants: [{ name: 'রঙ', options: [{ label: 'লাল', price_delta: 0, sku: '' }] }],
  });
  assert.equal(up2.slug, 'honey-2');
  assert.equal(up2.variants.length, 1);
  assert.equal(up2.variants[0].name, 'রঙ');
});
