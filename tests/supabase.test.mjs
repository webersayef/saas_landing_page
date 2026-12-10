// Supabase backend test — spins up a tiny fake PostgREST server
// (node:http, in-memory tables) and runs the store's async API against
// it with SUPABASE_URL pointed at the fake. Mirrors the stub-server
// approach of the sibling nextjs-landing-demo project. No real Supabase
// account is needed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

/* ---------------- fake PostgREST ---------------- */

const tables = {
  saas_users: [], saas_pages: [], saas_products: [], saas_orders: [],
  saas_ledger: [], saas_deposits: [], saas_email_outbox: [], saas_settings: [],
  saas_incomplete_leads: [], saas_admins: [], saas_admin_activity: [],
  saas_media: [],
};

function matches(row, searchParams) {
  for (const [key, val] of searchParams.entries()) {
    if (key === 'select' || key === 'order' || key === 'limit' || key === 'offset') continue;
    const m = /^eq\.(.*)$/.exec(val);
    if (!m) return false;
    // jsonb text extraction filter: custom_domain->>hostname=eq.<host>
    if (key.includes('->>')) {
      const [col, field] = key.split('->>');
      if (String(row[col]?.[field] ?? '') !== m[1]) return false;
      continue;
    }
    if (String(row[key] ?? '') !== m[1]) return false;
  }
  return true;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://fake');
  const m = /^\/rest\/v1\/(\w+)$/.exec(url.pathname);
  res.setHeader('Content-Type', 'application/json');
  if (!m || !tables[m[1]]) { res.statusCode = 404; return res.end('[]'); }
  const rows = tables[m[1]];
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const data = body ? JSON.parse(body) : null;
    if (req.method === 'GET') {
      return res.end(JSON.stringify(rows.filter((r) => matches(r, url.searchParams))));
    }
    if (req.method === 'POST') {
      const row = { created_at: new Date().toISOString(), ...data };
      rows.push(row);
      res.statusCode = 201;
      return res.end(JSON.stringify([row]));
    }
    if (req.method === 'PATCH') {
      const hit = rows.filter((r) => matches(r, url.searchParams));
      hit.forEach((r) => Object.assign(r, data));
      return res.end(JSON.stringify(hit));
    }
    if (req.method === 'DELETE') {
      const hit = rows.filter((r) => matches(r, url.searchParams));
      tables[m[1]] = rows.filter((r) => !hit.includes(r));
      return res.end(JSON.stringify(hit));
    }
    res.statusCode = 405;
    return res.end('[]');
  });
});

let store, billing, passwords, templates, settings, plans;
const DAY = 86400000;

before(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  process.env.SUPABASE_URL = `http://127.0.0.1:${server.address().port}`;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake-service-role-key';
  process.env.SESSION_SECRET = 'test-secret';
  store = await import('../lib/store.js');
  settings = await import('../lib/settings.js');
  plans = await import('../lib/plans.js');
  billing = await import('../lib/billing.js');
  passwords = await import('../lib/passwords.js');
  templates = await import('../lib/templates.js');
  assert.equal(store.supabaseEnabled(), true);
});
after(() => server.close());

let seq = 0;
async function makeUser(balance = 0, paidThroughOffsetDays = 30) {
  seq += 1;
  const u = await store.createUser({
    name: `SB User ${seq}`, email: `sb${seq}@test.dev`,
    shopName: `SB Shop ${seq}`, passwordHash: passwords.hashPassword('secret1'),
  });
  if (balance) await store.creditWallet(u.id, balance, 'deposit', 'test seed');
  await store.updateUser(u.id, {
    paidThrough: new Date(Date.now() + paidThroughOffsetDays * DAY).toISOString(),
    billingWarnFor: null, billingFailFor: null,
  });
  return await store.getUserById(u.id);
}
async function makePage(user, slug) {
  const product = await store.createProduct({ userId: user.id, name: 'প্রোডাক্ট', price: 500, imageUrl: '' });
  return await store.createPage({
    userId: user.id, title: user.shopName, slug,
    templateId: 'classic-sales', productId: product.id,
    sections: templates.buildSections('classic-sales', product),
  });
}

/* ---------------- tests ---------------- */

test('supabase: createUser → getUserByEmail → getUserById round-trip', async () => {
  const u = await makeUser(0, 30);
  const byEmail = await store.getUserByEmail(u.email);
  assert.equal(byEmail.id, u.id);
  assert.equal(byEmail.shopName, u.shopName);
  assert.equal(byEmail.walletBalance, 0);
  assert.ok(passwords.verifyPassword('secret1', byEmail.passwordHash));
  const byId = await store.getUserById(u.id);
  assert.equal(byId.email, u.email);
  assert.equal(await store.getUserByEmail('nobody@test.dev'), null);
});

test('supabase: tenant isolation', async () => {
  const a = await makeUser(0, 30);
  const b = await makeUser(0, 30);
  const page = await makePage(a, 'sb-a-shop');
  const product = (await store.listProductsByUser(a.id))[0];
  const order = await store.createOrder({
    userId: a.id, pageId: page.id, productId: product.id,
    customerName: 'কাস্টমার', phone: '01700000000', address: 'ঢাকা', quantity: 1, total: 500,
  });
  assert.equal((await store.listPagesByUser(b.id)).length, 0);
  assert.equal((await store.listOrdersByUser(b.id)).length, 0);
  assert.equal(await store.getPageByIdForUser(page.id, b.id), null);
  assert.equal(await store.getProductByIdForUser(product.id, b.id), null);
  assert.equal(await store.updatePageForUser(page.id, b.id, { title: 'হ্যাক' }), null);
  assert.equal(await store.deletePageForUser(page.id, b.id), false);
  assert.equal(await store.updateOrderStatusForUser(order.id, b.id, 'cancelled'), null);
  assert.equal((await store.getPageByIdForUser(page.id, a.id)).title, a.shopName);
  // Slug lookup (public page path) still finds A's page.
  assert.equal((await store.getPageBySlug('sb-a-shop')).id, page.id);
});

test('supabase: deposit approve credits wallet, double-approve blocked', async () => {
  const user = await makeUser(0, 30);
  const dep = await store.createDeposit({ userId: user.id, method: 'bKash', trxId: 'SBTRX1', amount: 900 });
  const approved = await store.approveDeposit(dep.id);
  assert.equal(approved.status, 'approved');
  assert.equal((await store.getUserById(user.id)).walletBalance, 900);
  assert.ok((await store.listLedgerByUser(user.id))
    .some((e) => e.type === 'deposit' && e.amount === 900 && e.balanceAfter === 900));
  assert.equal(await store.approveDeposit(dep.id), null);
  assert.equal((await store.getUserById(user.id)).walletBalance, 900);
});

test('supabase: auth fields round-trip (verify code + login lockout state)', async () => {
  seq += 1;
  const u = await store.createUser({
    name: `SB Auth ${seq}`, email: `sbauth${seq}@test.dev`,
    shopName: 'Auth Shop', passwordHash: passwords.hashPassword('secret123'),
    emailVerified: false, status: 'pending',
    verifyCodeHash: 'deadbeef', verifyCodeExpiresAt: new Date(Date.now() + 600000).toISOString(),
    verifyAttempts: 0, verifySentAt: new Date().toISOString(),
  });
  const got = await store.getUserByEmail(u.email);
  assert.equal(got.emailVerified, false);
  assert.equal(got.status, 'pending');
  assert.equal(got.verifyCodeHash, 'deadbeef');
  assert.equal(got.verifyAttempts, 0);
  assert.ok(got.verifySentAt);
  // Verify + lockout patches persist through PostgREST mapping.
  await store.updateUser(u.id, {
    emailVerified: true, status: 'active', verifyCodeHash: null,
    verifyCodeExpiresAt: null, verifyAttempts: 0, verifySentAt: null,
    failedLogins: 3, lockUntil: null,
  });
  const after = await store.getUserById(u.id);
  assert.equal(after.emailVerified, true);
  assert.equal(after.status, 'active');
  assert.equal(after.verifyCodeHash, null);
  assert.equal(after.failedLogins, 3);
  // Default createUser (seed/demo path) stays verified + active.
  const plain = await makeUser(0, 30);
  assert.equal(plain.emailVerified, true);
  assert.equal(plain.status, 'active');
});

test('supabase: site settings record round-trip (insert then patch-merge)', async () => {
  assert.equal(await store.getSiteSettings(), null);
  const first = await store.updateSiteSettings({ announcement: 'হ্যালো', registrationOpen: false });
  assert.equal(first.announcement, 'হ্যালো');
  assert.ok(first.updatedAt);
  const second = await store.updateSiteSettings({ supportPhone: '01700000000' });
  // Merge semantics: earlier keys survive a later partial patch, and
  // there is still exactly ONE settings row.
  assert.equal(second.announcement, 'হ্যালো');
  assert.equal(second.registrationOpen, false);
  assert.equal(second.supportPhone, '01700000000');
  const got = await store.getSiteSettings();
  assert.equal(got.supportPhone, '01700000000');
  assert.equal(tables.saas_settings.length, 1);
  assert.equal(tables.saas_settings[0].id, 'global');
});

test('supabase: missing saas_settings table degrades reads to defaults (fail-safe)', async () => {
  // Simulate the live DB before the owner re-runs supabase-saas-setup.sql:
  // the table does not exist, so PostgREST answers 404 and sb() throws.
  // getSiteSettings/getSettings must swallow that and serve defaults —
  // the homepage and billing must never go down over a settings read.
  const saved = tables.saas_settings;
  delete tables.saas_settings;
  try {
    assert.equal(await store.getSiteSettings(), null); // no throw
    const s = await settings.getSettings();
    assert.deepEqual(s.pricing, plans.DEFAULT_PRICING);
    assert.equal(s.registrationOpen, true);
    assert.equal(s.announcement, '');
    assert.equal(await settings.isRegistrationOpen(), true);
    const eff = await settings.getEffectivePricing();
    assert.equal(plans.priceWithPricing(eff, 2), 500);
    assert.equal(plans.priceWithPricing(eff, 7), 1500);
  } finally {
    tables.saas_settings = saved;
  }
  // Table restored → the stored record reads back again.
  assert.equal((await store.getSiteSettings()).supportPhone, '01700000000');
});

test('supabase: phase6a order fields + per-tenant cooldown + modules round-trip', async () => {
  const a = await makeUser(0, 30);
  const b = await makeUser(0, 30);
  const page = await makePage(a, 'sb-6a-shop');
  const product = (await store.listProductsByUser(a.id))[0];
  const order = await store.createOrder({
    userId: a.id, pageId: page.id, productId: product.id,
    customerName: 'কাস্টমার', phone: '01712345678', address: 'ঢাকা',
    quantity: 2, total: 1000,
    items: [{ productId: product.id, name: 'প্রোডাক্ট', price: 500, quantity: 2 }],
    subtotal: 1000, deliveryCharge: 0, ip: '1.2.3.4',
  });
  assert.equal(order.items[0].name, 'প্রোডাক্ট');
  assert.equal(order.subtotal, 1000);
  assert.equal(order.ip, '1.2.3.4');
  // courier write-back through the generic tenant-scoped patch
  const patched = await store.updateOrderForUser(order.id, a.id, {
    courierProvider: 'steadfast', courierConsignmentId: 'SF-9',
    courierStatus: 'sent', courierError: null,
  });
  assert.equal(patched.courierConsignmentId, 'SF-9');
  assert.equal(await store.updateOrderForUser(order.id, b.id, { courierStatus: 'failed' }), null);
  const back = await store.getOrderByIdForUser(order.id, a.id);
  assert.equal(back.courierStatus, 'sent');
  // per-tenant cooldown lookup: hits for A, never for B
  const since = new Date(Date.now() - 3600 * 1000).toISOString();
  assert.ok(await store.findRecentOrderByPhoneForUser(a.id, '01712345678', since));
  assert.equal(await store.findRecentOrderByPhoneForUser(b.id, '01712345678', since), null);
  // legacy status normalises on read
  await store.updateOrderStatusForUser(order.id, a.id, 'confirmed');
  assert.equal((await store.getOrderByIdForUser(order.id, a.id)).status, 'processing');
  // modules JSON (order protection config) round-trips on the user row
  await store.updateUser(a.id, { modules: { protection: { enabled: false, cooldownHours: 6 } } });
  const aBack = await store.getUserById(a.id);
  assert.equal(aBack.modules.protection.enabled, false);
  assert.equal(aBack.modules.protection.cooldownHours, 6);
  // courier defaults include the Phase 6A Pathao fields
  assert.equal(aBack.courier.pathaoStoreId, '');
  assert.ok('pathaoDefaultCityId' in aBack.courier);
});

test('supabase: phase6b incomplete leads round-trip (upsert/convert/isolation)', async () => {
  const a = await makeUser(0, 30);
  const b = await makeUser(0, 30);
  const page = await makePage(a, 'sb-6b-shop');
  const cap = (userId, over = {}) => store.upsertIncompleteLeadForUser({
    userId, pageId: page.id, pageSlug: page.slug, sessionId: 'sess-sb6b0001',
    customerName: 'রহিম', phone: '01712345678', address: 'ঢাকা',
    items: [{ productId: 'p1', name: 'প্রোডাক্ট', price: 500, quantity: 1 }],
    subtotal: 500, ...over,
  });
  const first = await cap(a.id);
  assert.equal(first.created, true);
  assert.equal(first.lead.status, 'pending');
  const refreshed = await cap(a.id, { customerName: 'রহিম উদ্দিন', subtotal: 900 });
  assert.equal(refreshed.created, false);
  assert.equal(refreshed.lead.id, first.lead.id);
  assert.equal(refreshed.lead.customerName, 'রহিম উদ্দিন');
  assert.equal(refreshed.lead.subtotal, 900);
  assert.equal(tables.saas_incomplete_leads.length, 1);
  // row mapping: snake_case columns on the wire
  const row = tables.saas_incomplete_leads[0];
  assert.equal(row.user_id, a.id);
  assert.equal(row.session_id, 'sess-sb6b0001');
  assert.equal(row.page_slug, 'sb-6b-shop');
  // phone-fallback lookup + conversion persist through PostgREST
  const byPhone = await store.findIncompleteLeadByPhoneForUser(a.id, '01712345678');
  assert.equal(byPhone.id, first.lead.id);
  const conv = await store.updateIncompleteLeadForUser(first.lead.id, a.id, {
    status: 'converted', convertedOrderId: '00000000-0000-0000-0000-0000000000aa',
  });
  assert.equal(conv.status, 'converted');
  assert.equal(await store.findIncompleteLeadByPhoneForUser(a.id, '01712345678'), null);
  // converted is terminal for capture; tenant B is fully isolated
  const again = await cap(a.id, { customerName: 'বদল' });
  assert.equal(again.skipped, true);
  assert.equal(again.lead.customerName, 'রহিম উদ্দিন');
  assert.equal((await store.listIncompleteLeadsByUser(b.id)).length, 0);
  assert.equal(await store.updateIncompleteLeadForUser(first.lead.id, b.id, { status: 'discarded' }), null);
  assert.equal(await store.deleteIncompleteLeadForUser(first.lead.id, b.id), false);
  assert.equal(await store.deleteIncompleteLeadForUser(first.lead.id, a.id), true);
  assert.equal(tables.saas_incomplete_leads.length, 0);
});

test('supabase: billing deduction via fake PostgREST', async () => {
  const user = await makeUser(1000, -1); // due yesterday
  await makePage(user, 'sb-deduct-shop');
  const beforeDue = (await store.getUserById(user.id)).paidThrough;
  const summary = await billing.runBillingCycle(null, new Date());
  const after = await store.getUserById(user.id);
  assert.ok(summary.deducted.some((d) => d.userId === user.id && d.amount === 299));
  assert.equal(after.walletBalance, 701);
  assert.equal(after.paidThrough, new Date(new Date(beforeDue).getTime() + 30 * DAY).toISOString());
  assert.ok((await store.listLedgerByUser(user.id))
    .some((e) => e.type === 'subscription' && e.amount === -299 && e.balanceAfter === 701));
  assert.ok((await store.listOutbox()).some((m) => m.userId === user.id && m.kind === 'subscription_paid'));
});

test('supabase: custom domain round-trip + platform-wide lookup (Phase 7)', async () => {
  const a = await makeUser(0, 30);
  const b = await makeUser(0, 30);
  const pageA = await makePage(a, 'sb-dom-a');
  const pageB = await makePage(b, 'sb-dom-b');
  assert.equal(pageA.customDomain, null);
  const cd = {
    hostname: 'sb-shop.example.com', status: 'pending',
    addedAt: new Date().toISOString(), lastCheckedAt: null,
  };
  const updated = await store.updatePageForUser(pageA.id, a.id, { customDomain: cd });
  assert.equal(updated.customDomain.hostname, 'sb-shop.example.com');
  assert.equal(updated.customDomain.status, 'pending');
  // Lookup by the jsonb hostname resolves the page platform-wide…
  const found = await store.getPageByCustomDomain('sb-shop.example.com');
  assert.equal(found.id, pageA.id);
  assert.equal(found.userId, a.id);
  assert.equal(await store.getPageByCustomDomain('nobody.example.com'), null);
  // …and tenant B cannot overwrite tenant A's page record.
  assert.equal(await store.updatePageForUser(pageA.id, b.id, { customDomain: null }), null);
  const stillThere = await store.getPageByCustomDomain('sb-shop.example.com');
  assert.equal(stillThere.customDomain.status, 'pending');
  // Status flip + detach round-trip through the row mapping.
  await store.updatePageForUser(pageA.id, a.id, {
    customDomain: { ...cd, status: 'active', lastCheckedAt: new Date().toISOString() },
  });
  assert.equal((await store.getPageByCustomDomain('sb-shop.example.com')).customDomain.status, 'active');
  await store.updatePageForUser(pageA.id, a.id, { customDomain: null });
  assert.equal(await store.getPageByCustomDomain('sb-shop.example.com'), null);
  assert.equal((await store.getPageByIdForUser(pageB.id, b.id)).customDomain, null);
});

test('supabase: page delivery settings round-trip (Phase 10)', async () => {
  const a = await makeUser(0, 30);
  const page = await makePage(a, 'sb-delivery');
  assert.equal(page.delivery, null);
  const delivery = {
    inside: 70, outside: 130,
    freeDelivery: { enabled: true, type: 'amount', threshold: 2000, productIds: [] },
  };
  const updated = await store.updatePageForUser(page.id, a.id, { delivery });
  assert.deepEqual(updated.delivery, delivery);
  const reread = await store.getPageBySlug('sb-delivery');
  assert.deepEqual(reread.delivery, delivery);
  await store.updatePageForUser(page.id, a.id, { delivery: null });
  assert.equal((await store.getPageBySlug('sb-delivery')).delivery, null);
});

test('supabase: admins + activity round-trip (Phase 8)', async () => {
  const created = await store.createAdmin({
    name: 'SB অ্যাডমিন', email: 'sb-admin@test.dev',
    passwordHash: passwords.hashPassword('admin-pass-1'),
    role: 'accountant', permissions: ['overview', 'deposits', 'billing'],
  });
  assert.equal(tables.saas_admins.length, 1);
  const byEmail = await store.getAdminByEmail('sb-admin@test.dev');
  assert.equal(byEmail.id, created.id);
  assert.deepEqual(byEmail.permissions, ['overview', 'deposits', 'billing']);
  assert.ok(passwords.verifyPassword('admin-pass-1', byEmail.passwordHash));
  const patched = await store.updateAdmin(created.id, { status: 'disabled', failedLogins: 3 });
  assert.equal(patched.status, 'disabled');
  assert.equal(patched.failedLogins, 3);
  assert.equal((await store.listAdmins()).length, 1);
  await store.logAdminActivity({
    actorKind: 'admin', actorId: created.id, actorName: 'SB অ্যাডমিন',
    action: 'approveDeposit', detail: 'ডিপোজিট অনুমোদন — টেস্ট',
  });
  await store.logAdminActivity({
    actorKind: 'master', actorId: null, actorName: 'মাস্টার অ্যাডমিন',
    action: 'createAdmin', detail: 'নতুন অ্যাডমিন — টেস্ট',
  });
  const log = await store.listAdminActivity(10);
  assert.equal(log.length, 2);
  assert.equal(log[0].action, 'createAdmin'); // newest first
  assert.equal(log[0].actorKind, 'master');
  assert.equal(log[1].actorId, created.id);
  await store.deleteAdmin(created.id);
  assert.equal(await store.getAdminById(created.id), null);
  assert.equal(tables.saas_admins.length, 0);
});

test('supabase: phase9 rich product + page attachments round-trip', async () => {
  const u = await makeUser();
  const p = await store.createProduct({
    userId: u.id, name: 'রিচ প্রোডাক্ট', subtitle: 'সাবটাইটেল', description: 'বিবরণ',
    price: 1250, regularPrice: 1800, images: ['/1.jpg', '/2.jpg'],
    variants: [{ name: 'সাইজ', options: [{ label: 'বড়', price_delta: 150, sku: 'B' }] }],
    stock: 5, status: 'active', sort: 2,
  });
  const got = await store.getProductByIdForUser(p.id, u.id);
  assert.equal(got.subtitle, 'সাবটাইটেল');
  assert.equal(got.regularPrice, 1800);
  assert.deepEqual(got.images, ['/1.jpg', '/2.jpg']);
  assert.equal(got.imageUrl, '/1.jpg');
  assert.equal(got.variants[0].options[0].price_delta, 150);
  assert.equal(got.stock, 5);
  assert.equal(got.sort, 2);

  const patched = await store.updateProductForUser(p.id, u.id, { status: 'hidden', stock: null });
  assert.equal(patched.status, 'hidden');
  assert.equal(patched.stock, null);

  const page = await store.createPage({
    userId: u.id, title: 'P9', slug: `sb-p9-${seq}`, templateId: 'classic-sales',
    productId: p.id, productIds: [p.id],
    sections: templates.buildSections('classic-sales', p),
  });
  assert.deepEqual(page.productIds, [p.id]);
  const repatched = await store.updatePageForUser(page.id, u.id, { productIds: [] });
  assert.deepEqual(repatched.productIds, []);
});

test('supabase: phase9 media records round-trip + tenant scoping', async () => {
  const u1 = await makeUser();
  const u2 = await makeUser();
  const m = await store.createMedia({
    userId: u1.id, name: 'ছবি.png', url: 'https://x/storage/saas-media/a.png',
    path: `${u1.id}/a.png`, size: 123, contentType: 'image/png',
  });
  assert.equal(m.url, 'https://x/storage/saas-media/a.png');
  assert.deepEqual((await store.listMediaByUser(u1.id)).map((x) => x.id), [m.id]);
  assert.deepEqual(await store.listMediaByUser(u2.id), []);
  assert.equal(await store.getMediaByIdForUser(m.id, u2.id), null);
  assert.equal(await store.deleteMediaForUser(m.id, u2.id), false);
  assert.equal(await store.deleteMediaForUser(m.id, u1.id), true);
  assert.equal(tables.saas_media.length, 0);
});
