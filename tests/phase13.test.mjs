// Phase 13 regression tests — the three live-site failures the
// owner reported (template import silently fails, deletes look
// stale until reload, media upload fails) all lived in paths the
// old fake PostgREST could not see: it accepted ANY column name,
// so a code↔schema drift was invisible. This file's fake is
// STRICT: the schema is parsed out of supabase-saas-setup.sql and,
// like real PostgREST, unknown columns are rejected with
// PGRST204 and unknown tables with a 404 — plus a strict Storage
// stub that records the exact upload request.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';

/* ---------------- strict fake (PostgREST + Storage) ---------------- */

function parseSchema(sqlText) {
  const schema = {};
  const re = /create table if not exists (\w+) \(([\s\S]*?)\n\);/g;
  let m;
  while ((m = re.exec(sqlText))) {
    const cols = [];
    for (const line of m[2].split('\n')) {
      const t = line.trim().replace(/--.*$/, '').trim();
      if (!t) continue;
      const first = t.split(/\s+/)[0].replace(/,$/, '');
      if (['primary', 'foreign', 'unique', 'check', 'constraint'].includes(first)) continue;
      cols.push(first);
    }
    schema[m[1]] = cols;
  }
  const are = /alter table (\w+) add column if not exists (\w+)/g;
  while ((m = are.exec(sqlText))) {
    if (schema[m[1]] && !schema[m[1]].includes(m[2])) schema[m[1]].push(m[2]);
  }
  return schema;
}

const FULL_SCHEMA = parseSchema(
  fs.readFileSync(new URL('../supabase-saas-setup.sql', import.meta.url), 'utf8'));

// The live DB as the owner hit it on 2026-12-10: the Phase 9 SQL
// block (product_ids, the rich product columns, the saas_media
// table) had never been run there.
function prePhase9Schema() {
  const s = JSON.parse(JSON.stringify(FULL_SCHEMA));
  s.saas_pages = s.saas_pages.filter((c) => !['product_ids', 'delivery', 'custom_domain'].includes(c));
  s.saas_products = s.saas_products.filter((c) => !['subtitle', 'description', 'regular_price', 'images', 'variants', 'stock', 'status', 'sort'].includes(c));
  delete s.saas_media;
  return s;
}

function makeServer(schema, storageLog, { bucketExists = true } = {}) {
  const tables = {};
  for (const t of Object.keys(schema)) tables[t] = [];
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://fake');
    res.setHeader('Content-Type', 'application/json');
    const sm = /^\/storage\/v1\/object\/([\w-]+)\/(.+)$/.exec(url.pathname);
    if (sm) {
      storageLog.push({ method: req.method, path: url.pathname, headers: req.headers });
      if (!bucketExists || sm[1] !== 'saas-media') {
        res.statusCode = 404;
        return res.end(JSON.stringify({ statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' }));
      }
      if (req.method === 'POST') return res.end(JSON.stringify({ Key: `${sm[1]}/${sm[2]}` }));
      if (req.method === 'DELETE') return res.end(JSON.stringify([]));
      res.statusCode = 405;
      return res.end('{}');
    }
    const m = /^\/rest\/v1\/(\w+)$/.exec(url.pathname);
    if (!m || !schema[m[1]]) {
      res.statusCode = 404;
      return res.end(JSON.stringify({ code: '42P01', message: `relation "public.${m ? m[1] : '?'}" does not exist` }));
    }
    const cols = schema[m[1]];
    const rows = tables[m[1]];
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const data = body ? JSON.parse(body) : null;
      const matches = (row) => {
        for (const [key, val] of url.searchParams.entries()) {
          if (['select', 'order', 'limit', 'offset'].includes(key)) continue;
          const em = /^eq\.(.*)$/.exec(val);
          if (!em) return false;
          if (key.includes('->>')) {
            const [col, field] = key.split('->>');
            if (String(row[col]?.[field] ?? '') !== em[1]) return false;
            continue;
          }
          if (String(row[key] ?? '') !== em[1]) return false;
        }
        return true;
      };
      if (req.method === 'GET') return res.end(JSON.stringify(rows.filter(matches)));
      if (data && (req.method === 'POST' || req.method === 'PATCH')) {
        for (const k of Object.keys(data)) {
          if (!cols.includes(k)) {
            res.statusCode = 400;
            return res.end(JSON.stringify({
              code: 'PGRST204',
              message: `Could not find the '${k}' column of '${m[1]}' in the schema cache`,
            }));
          }
        }
      }
      if (req.method === 'POST') {
        const row = { created_at: new Date().toISOString(), ...data };
        rows.push(row);
        res.statusCode = 201;
        return res.end(JSON.stringify([row]));
      }
      if (req.method === 'PATCH') {
        const hit = rows.filter(matches);
        hit.forEach((r) => Object.assign(r, data));
        return res.end(JSON.stringify(hit));
      }
      if (req.method === 'DELETE') {
        const hit = rows.filter(matches);
        tables[m[1]] = rows.filter((r) => !hit.includes(r));
        return res.end(JSON.stringify(hit));
      }
      res.statusCode = 405;
      return res.end('[]');
    });
  });
}

let store, mediaLib, templates, httpLib;
let fullServer, simServer, noBucketServer;
const storageLog = [];

before(async () => {
  fullServer = makeServer(FULL_SCHEMA, storageLog);
  await new Promise((r) => fullServer.listen(0, '127.0.0.1', r));
  process.env.SUPABASE_URL = `http://127.0.0.1:${fullServer.address().port}`;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake-service-role-key';
  process.env.SESSION_SECRET = ['phase13', 'test'].join('-');
  store = await import('../lib/store.js');
  mediaLib = await import('../lib/media.js');
  templates = await import('../lib/templates.js');
  httpLib = await import('../lib/http.js');
  assert.equal(store.supabaseEnabled(), true);
});
after(() => { fullServer.close(); if (simServer) simServer.close(); if (noBucketServer) noBucketServer.close(); });

const useServer = (srv) => {
  process.env.SUPABASE_URL = `http://127.0.0.1:${srv.address().port}`;
};

/* ---------------- tests ---------------- */

test('phase13: UI-shaped Supabase flow — template import, delete→list, upload→list', async () => {
  useServer(fullServer);
  const u = await store.createUser({
    name: 'P13', email: 'p13@t.dev', shopName: 'P13 Shop', passwordHash: 'x',
  });
  // The exact rich shape the Phase 9 product form posts.
  const p = await store.createProduct({
    userId: u.id, name: 'সালাত হিজাব', subtitle: 'প্রিমিয়াম কটন', description: 'বিবরণ',
    price: 2050, regularPrice: 2400, images: ['https://img/1.jpg', 'https://img/2.jpg'],
    variants: [{ name: 'কালার', options: [{ label: 'কালো', price_delta: 0, sku: '' }] }],
    stock: 7, status: 'active', sort: 0,
  });
  // The exact shape the "নতুন পেজ" create posts for a template:
  // template sections + attach list + delivery config.
  const page = await store.createPage({
    userId: u.id, title: 'P13 হিজাব শপ', slug: 'p13-hijab', templateId: 'salat-hijab',
    productId: p.id, productIds: [p.id],
    sections: templates.buildSections('salat-hijab', p),
    delivery: { inside: 60, outside: 120, freeDelivery: { enabled: false, type: 'amount', threshold: 0, productIds: [] } },
  });
  assert.equal(page.templateId, 'salat-hijab');
  assert.deepEqual(page.productIds, [p.id]);
  assert.deepEqual(page.sections.map((s) => s.type),
    ['hero', 'gallery', 'benefits', 'problemSolution', 'ctaBanner', 'offer', 'benefits', 'contact', 'orderForm']);
  const reread = (await store.listPagesByUser(u.id)).find((x) => x.id === page.id);
  assert.equal(reread.sections.length, 9);
  assert.equal(reread.delivery.inside, 60);

  // Delete → the very next list call (what the UI makes) excludes it.
  assert.equal(await store.deleteProductForUser(p.id, u.id), true);
  assert.deepEqual(await store.listProductsByUser(u.id), []);

  // Upload: bytes via the Storage contract, record via PostgREST.
  storageLog.length = 0;
  const stored = await mediaLib.storeUpload(u.id, Buffer.from([137, 80, 78, 71]), 'image/png', 'png');
  assert.equal(stored.ok, true);
  assert.equal(stored.path.startsWith(`${u.id}/`), true);
  assert.equal(stored.url, `${process.env.SUPABASE_URL}/storage/v1/object/public/saas-media/${stored.path}`);
  assert.equal(storageLog.length, 1);
  assert.equal(storageLog[0].method, 'POST');
  assert.equal(storageLog[0].path, `/storage/v1/object/saas-media/${stored.path}`);
  assert.equal(storageLog[0].headers.authorization, 'Bearer fake-service-role-key');
  assert.equal(storageLog[0].headers.apikey, 'fake-service-role-key');
  assert.equal(storageLog[0].headers['content-type'], 'image/png');

  const rec = await store.createMedia({
    userId: u.id, name: 'ছবি.png', url: stored.url, path: stored.path, size: 4, contentType: 'image/png',
  });
  assert.deepEqual((await store.listMediaByUser(u.id)).map((x) => x.id), [rec.id]);
  assert.equal(await store.deleteMediaForUser(rec.id, u.id), true);
  assert.deepEqual(await store.listMediaByUser(u.id), []);
});

test('phase13: pre-Phase-9 live DB reproduces the owner failures (and they surface, not vanish)', async () => {
  simServer = makeServer(prePhase9Schema(), []);
  await new Promise((r) => simServer.listen(0, '127.0.0.1', r));
  useServer(simServer);
  const u = await store.createUser({
    name: 'SIM', email: 'sim@t.dev', shopName: 'Sim Shop', passwordHash: 'x',
  });
  // Rich product write is rejected, naming the missing column.
  await assert.rejects(
    () => store.createProduct({ userId: u.id, name: 'X', price: 100, subtitle: 's' }),
    /Could not find the '(subtitle|description|regular_price|images|variants|stock|status|sort)' column of 'saas_products'/);
  // Template import (page create) is rejected, naming product_ids —
  // this is the exact write the dashboard's create posts.
  await assert.rejects(
    () => store.createPage({
      userId: u.id, title: 'T', slug: 'sim-page', templateId: 'salat-hijab',
      productId: null, productIds: [],
      sections: templates.buildSections('salat-hijab', null), delivery: null,
    }),
    /Could not find the '(product_ids|delivery|custom_domain)' column of 'saas_pages'/);
  // Media record insert hits the missing table.
  await assert.rejects(
    () => store.createMedia({ userId: u.id, name: 'a.png', url: 'https://x/a.png', path: `${u.id}/a.png`, size: 1, contentType: 'image/png' }),
    /saas_media/);
  useServer(fullServer);
});

test('phase13: storage bucket missing degrades to the clear storageMissing error', async () => {
  noBucketServer = makeServer(FULL_SCHEMA, [], { bucketExists: false });
  await new Promise((r) => noBucketServer.listen(0, '127.0.0.1', r));
  useServer(noBucketServer);
  const r = await mediaLib.storeUpload('some-user-id', Buffer.from([1]), 'image/png', 'png');
  assert.equal(r.ok, false);
  assert.equal(r.storageMissing, true);
  useServer(fullServer);
});

test('phase13: no-store helper pins Cache-Control on API responses', () => {
  assert.equal(httpLib.NO_STORE_HEADERS['Cache-Control'], 'no-store');
  const res = new Response('{}', { headers: { 'Content-Type': 'application/json' } });
  const out = httpLib.noStore(res);
  assert.equal(out, res);
  assert.equal(out.headers.get('Cache-Control'), 'no-store');
});
