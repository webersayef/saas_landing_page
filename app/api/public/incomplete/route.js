// Public incomplete-order capture endpoint (Phase 6B — ported from
// the demo's /api/incomplete, multi-tenant).
//
// The shop page's order form POSTs (and beacons on pagehide) the
// customer's partial name/phone/address here BEFORE they submit, so
// an abandoned checkout can be recovered from
// Dashboard → ইনকমপ্লিট অর্ডার.
//
// Posture (demo parity): tenant resolved from the page slug FIRST —
// a capture can only ever land on that page owner's list; the
// tenant's module gate is checked next; every field is validated
// and length-capped; the items/subtotal are RECOMPUTED server-side
// from the page's sellable products (Phase 9: attached list or the
// legacy single product, variation + offer price included — the
// client sends only productId/variants/quantity; its totals are
// never trusted). Abuse bound: the (tenant, session) upsert means
// one browser session can only ever occupy ONE lead row, however
// often it posts. The client ignores all failures, so any
// unexpected error is a plain 500 { ok:false }.
import { NextResponse } from 'next/server';
import {
  getPageBySlug, listProductsByUser, getUserById,
  upsertIncompleteLeadForUser, deleteStaleIncompleteLeadsForUser,
} from '@/lib/store';
import { orderableProducts } from '@/lib/products';
import { priceOrderLines } from '@/lib/checkout';
import { getSubscriptionStatus } from '@/lib/billing';
import { isValidBdPhone, normalizeBdPhone } from '@/lib/order-protection';
import { getIncompleteSettings } from '@/lib/incomplete';
import { getPageSettings, applyProductOptions } from '@/lib/page-settings';
import { sendTelegramMessage } from '@/lib/telegram';

export async function POST(req) {
  try {
    // Read as text first: fetch JSON and sendBeacon Blob bodies both
    // arrive as text, and req.json() cannot be retried after a
    // failed parse (demo pattern).
    let body = null;
    try {
      body = JSON.parse(await req.text());
    } catch {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const page = await getPageBySlug(body.slug || '');
    if (!page) return NextResponse.json({ ok: false }, { status: 404 });
    const owner = await getUserById(page.userId);
    if (!owner || owner.suspended || getSubscriptionStatus(owner) === 'locked') {
      return NextResponse.json({ ok: false }, { status: 410 });
    }

    const settings = getIncompleteSettings(owner);

    // Retention enforcement rides capture hits — fire-and-forget,
    // keyed on created_at (the demo's no-cron choice). Runs before
    // the module gate so a stale pile still shrinks.
    if (settings.retentionDays > 0) {
      deleteStaleIncompleteLeadsForUser(
        owner.id,
        new Date(Date.now() - settings.retentionDays * 86400e3).toISOString()
      ).catch(() => {});
    }

    if (!settings.enabled) {
      return NextResponse.json({ ok: false, error: 'module inactive' }, { status: 403 });
    }

    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    if (sessionId.length < 8 || sessionId.length > 80) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const name = String(body.name || '').trim().slice(0, 200);
    if (name.length < 2) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    // SaaS adaptation: phones are normalised first (+880 / spaces /
    // dashes fold to the local 01… form), exactly like the order
    // endpoint, so capture and orders always store the same phone
    // and the phone-fallback conversion can match them.
    const phone = normalizeBdPhone(body.phone || '');
    if (!isValidBdPhone(phone)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const address = String(body.address || '').trim().slice(0, 500);

    // Items + subtotal are built HERE via the same recompute the
    // order endpoint uses (Phase 10: lib/checkout.js priceOrderLines
    // — multi-line carts included; the legacy single-line payload
    // still works). A lead whose product/variant pick does not
    // resolve still saves — with no items — because capture must
    // never fail the visitor; the phone number is the recovery
    // value.
    const sellable = applyProductOptions(
      orderableProducts(page, await listProductsByUser(page.userId)),
      getPageSettings(page));
    const rawLines = Array.isArray(body.items) && body.items.length
      ? body.items
      : [{ productId: body.productId, variants: body.variants, quantity: body.quantity }];
    const priced = priceOrderLines(sellable, rawLines);
    const items = priced.ok ? priced.items : [];
    const subtotal = priced.ok ? priced.subtotal : 0;

    const result = await upsertIncompleteLeadForUser({
      userId: owner.id, pageId: page.id, pageSlug: page.slug, sessionId,
      customerName: name, phone, address, items, subtotal,
    });

    // New-lead Telegram alert — only on CREATE (demo parity), only
    // when the tenant configured their own bot + enabled the alert.
    // sendTelegramMessage never throws and skips silently when
    // unconfigured.
    if (result.created && settings.telegramAlertNewLead) {
      await sendTelegramMessage(
        { token: settings.telegramBotToken, chatId: settings.telegramChatId },
        `🔔 নতুন লিড (অসম্পূর্ণ অর্ডার)\nনাম: ${name}\nফোন: ${phone}\nমোট: ৳${subtotal}`
      ).catch(() => {});
    }

    return NextResponse.json({ ok: true, created: !!result.created });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
