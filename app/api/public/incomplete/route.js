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
// from the page's product (the client sends only a quantity — its
// totals are never trusted). Abuse bound: the (tenant, session)
// upsert means one browser session can only ever occupy ONE lead
// row, however often it posts. The client ignores all failures, so
// any unexpected error is a plain 500 { ok:false }.
import { NextResponse } from 'next/server';
import {
  getPageBySlug, getProductById, getUserById,
  upsertIncompleteLeadForUser, deleteStaleIncompleteLeadsForUser,
} from '@/lib/store';
import { getSubscriptionStatus } from '@/lib/billing';
import { isValidBdPhone, normalizeBdPhone } from '@/lib/order-protection';
import { getIncompleteSettings } from '@/lib/incomplete';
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

    // Items + subtotal are built HERE from the page's product — the
    // SaaS page carries exactly one product (Phase 6A order model),
    // so the client's quantity is the only cart input.
    const product = page.productId ? await getProductById(page.productId) : null;
    const qtyRaw = Math.trunc(Number(body.quantity));
    const quantity = Number.isFinite(qtyRaw) ? Math.min(99, Math.max(1, qtyRaw)) : 1;
    const items = product
      ? [{ productId: product.id, name: product.name, price: product.price, quantity }]
      : [];
    const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);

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
