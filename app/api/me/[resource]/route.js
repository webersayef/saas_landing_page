// Tenant API — every handler resolves the session user first and every
// store call is scoped by that user's id (tenant isolation).
import { NextResponse } from 'next/server';
import { getTenantUser, publicUser, COURIER_CREDENTIAL_KEYS } from '@/lib/auth-server';
import {
  listPagesByUser, createPage, updatePageForUser, deletePageForUser, getPageBySlug,
  listProductsByUser, createProduct, updateProductForUser, deleteProductForUser,
  listOrdersByUser, updateOrderStatusForUser,
  listDepositsByUser, createDeposit, listLedgerByUser, updateUser,
  listIncompleteLeadsByUser, updateIncompleteLeadForUser, deleteIncompleteLeadForUser,
} from '@/lib/store';
import { getIncompleteSettings, effectiveWhatsappTemplate } from '@/lib/incomplete';
import { cleanProductInput } from '@/lib/products';
import { cleanDeliveryInput } from '@/lib/checkout';
import { buildSections, uniqueSlug } from '@/lib/templates';
import { sanitizeSections } from '@/lib/page-sections';
import { getSubscriptionStatus } from '@/lib/billing';
import { priceWithPricing } from '@/lib/plans';
import { getEffectivePricing } from '@/lib/settings';
import { cleanDashboardTheme } from '@/lib/dashboard-theme';
import { cleanPageDesign } from '@/lib/page-design';
import { getSiteSettings, cleanSiteSettings } from '@/lib/site-settings';

// Phase 13: every tenant-API response is explicitly no-store — the
// GET lists used to ship without any Cache-Control header, so the
// browser answered the post-delete refetch from its HTTP cache and
// deleted items stayed on screen until a manual reload.
const J = (data, init) => NextResponse.json(data, {
  ...init,
  headers: { 'Cache-Control': 'no-store', ...((init && init.headers) || {}) },
});
const err = (msg, status = 400) => J({ error: msg }, { status });

// Phase 13: a store failure (e.g. PostgREST rejecting a write
// because the live DB is missing a column) used to escape as an
// unhandled HTML 500 — the dashboard's res.json() then threw and
// the action failed in TOTAL silence (the "template won't import"
// symptom). Handlers are wrapped so any throw becomes a Bangla
// JSON error the UI can actually show.
const guard = (fn) => async (...args) => {
  try {
    return await fn(...args);
  } catch {
    return err('সার্ভারে সমস্যা হয়েছে — কিছুক্ষণ পর আবার চেষ্টা করুন।', 500);
  }
};

async function authed() {
  const user = await getTenantUser();
  return user;
}

async function getHandler(req, { params }) {
  const user = await authed();
  if (!user) return err('লগইন করুন।', 401);
  const { resource } = await params;

  if (resource === 'overview') {
    const pages = await listPagesByUser(user.id);
    const orders = await listOrdersByUser(user.id);
    return J({
      user: publicUser(user),
      status: getSubscriptionStatus(user),
      pageCount: pages.length,
      orderCount: orders.length,
      monthlyPrice: priceWithPricing(await getEffectivePricing(), pages.length),
      recentOrders: orders.slice(0, 5),
    });
  }
  if (resource === 'pages') return J({ pages: await listPagesByUser(user.id) });
  if (resource === 'products') return J({ products: await listProductsByUser(user.id) });
  if (resource === 'orders') return J({ orders: await listOrdersByUser(user.id) });
  if (resource === 'incomplete') {
    // Phase 6B: the tenant's captured incomplete-order leads, newest
    // first, plus the effective WhatsApp template for recovery links.
    const leads = await listIncompleteLeadsByUser(user.id);
    const counts = { pending: 0, converted: 0, discarded: 0 };
    for (const l of leads) if (counts[l.status] !== undefined) counts[l.status] += 1;
    return J({
      leads, counts,
      whatsappTemplate: effectiveWhatsappTemplate(getIncompleteSettings(user)),
      shopName: user.shopName || '',
    });
  }
  if (resource === 'wallet') {
    return J({
      balance: user.walletBalance,
      deposits: await listDepositsByUser(user.id),
      ledger: await listLedgerByUser(user.id),
    });
  }
  if (resource === 'settings') return J({ user: publicUser(user) });
  return err('পাওয়া যায়নি।', 404);
}

async function postHandler(req, { params }) {
  const user = await authed();
  if (!user) return err('লগইন করুন।', 401);
  const { resource } = await params;
  const body = await req.json().catch(() => ({}));

  if (resource === 'pages') {
    // 1-click create: template + product + shop name → live page.
    const title = String(body.title || user.shopName || 'আমার শপ').trim();
    const slug = await uniqueSlug(body.slug || title, async (s) => !!(await getPageBySlug(s)));
    const mine = await listProductsByUser(user.id);
    const product = body.productId
      ? mine.find((p) => p.id === body.productId) || null
      : null;
    // Phase 9: optional attach list at creation — ids must be the
    // owner's own products; unknown ids are dropped.
    const productIds = Array.isArray(body.productIds)
      ? body.productIds.filter((id) => mine.some((p) => p.id === id)).slice(0, 50)
      : [];
    const firstProduct = productIds.length
      ? mine.find((p) => p.id === productIds[0]) || product
      : product;
    // Phase 10: optional checkout delivery settings at creation —
    // validated against the owner's own product ids.
    let delivery = null;
    if (body.delivery !== undefined && body.delivery !== null) {
      const dv = cleanDeliveryInput(body.delivery, mine.map((p) => p.id));
      if (!dv.ok) return err(dv.error);
      delivery = dv.delivery;
    }
    const page = await createPage({
      userId: user.id, title, slug,
      templateId: body.templateId || 'classic-sales',
      productId: product?.id || null,
      productIds, delivery,
      design: body.design !== undefined ? cleanPageDesign(body.design) : null,
      sections: buildSections(body.templateId || 'classic-sales', firstProduct),
    });
    return J({ page });
  }
  if (resource === 'products') {
    // Phase 9: the full product form — validated by lib/products.js
    // (gallery/variants/stock caps, integer taka) before the store.
    const v = cleanProductInput(body);
    if (!v.ok) return err(v.error);
    return J({ product: await createProduct({ userId: user.id, ...v.product }) });
  }
  if (resource === 'wallet') {
    // Deposit request (bKash/Nagad + TrxID) — super admin approves.
    if (!body.amount || Number(body.amount) <= 0 || !body.trxId || !body.method) {
      return err('পরিমাণ, মাধ্যম ও TrxID দিন।');
    }
    return J({ deposit: await createDeposit({ userId: user.id, ...body }) });
  }
  return err('পাওয়া যায়নি।', 404);
}

async function patchHandler(req, { params }) {
  const user = await authed();
  if (!user) return err('লগইন করুন।', 401);
  const { resource } = await params;
  const body = await req.json().catch(() => ({}));

  if (resource === 'pages') {
    const patch = {};
    if (body.title != null) patch.title = String(body.title).trim();
    if (body.productId !== undefined) patch.productId = body.productId || null;
    if (body.productIds !== undefined) {
      // Phase 9 attach list: every id must be one of the owner's
      // OWN products — attaching another tenant's product (or a
      // made-up id) is rejected, never silently stored.
      if (!Array.isArray(body.productIds)) return err('প্রোডাক্ট তালিকা সঠিক নয়।');
      const mine = await listProductsByUser(user.id);
      const ids = body.productIds.map((x) => String(x));
      if (ids.length > 50 || ids.some((id) => !mine.some((p) => p.id === id))) {
        return err('শুধু নিজের প্রোডাক্টই সংযুক্ত করা যাবে।');
      }
      patch.productIds = [...new Set(ids)];
    }
    if (body.delivery !== undefined) {
      // Phase 10: checkout delivery settings (null clears back to
      // the platform defaults). A 'product' free-delivery rule may
      // only name the owner's own products.
      if (body.delivery === null) {
        patch.delivery = null;
      } else {
        const mine = await listProductsByUser(user.id);
        const dv = cleanDeliveryInput(body.delivery, mine.map((p) => p.id));
        if (!dv.ok) return err(dv.error);
        patch.delivery = dv.delivery;
      }
    }
    if (body.design !== undefined) {
      // Phase 17: per-page font/button design — whitelist-sanitised
      // (null clears back to Hind Siliguri + classic/shine defaults).
      patch.design = body.design === null ? null : cleanPageDesign(body.design);
    }
    // Sections are sanitised server-side: unknown types and malformed
    // entries are dropped, so bad data can never reach the public page.
    if (Array.isArray(body.sections)) patch.sections = sanitizeSections(body.sections);
    const page = await updatePageForUser(body.id, user.id, patch);
    return page ? J({ page }) : err('পেজ পাওয়া যায়নি।', 404);
  }
  if (resource === 'products') {
    const v = cleanProductInput(body, { partial: true });
    if (!v.ok) return err(v.error);
    const product = await updateProductForUser(body.id, user.id, v.product);
    return product ? J({ product }) : err('প্রোডাক্ট পাওয়া যায়নি।', 404);
  }
  if (resource === 'orders') {
    const order = await updateOrderStatusForUser(body.id, user.id, String(body.status || 'pending'));
    return order ? J({ order }) : err('অর্ডার পাওয়া যায়নি।', 404);
  }
  if (resource === 'incomplete') {
    // Discard / restore only — 'converted' is terminal (set by the
    // order endpoint, never by hand).
    const status = String(body.status || '');
    if (status !== 'discarded' && status !== 'pending') return err('অবৈধ স্ট্যাটাস।');
    const current = (await listIncompleteLeadsByUser(user.id)).find((l) => l.id === body.id);
    if (!current) return err('লিড পাওয়া যায়নি।', 404);
    if (current.status === 'converted') return err('কনভার্টেড লিড বদলানো যায় না।');
    const lead = await updateIncompleteLeadForUser(body.id, user.id, { status });
    return lead ? J({ lead }) : err('লিড পাওয়া যায়নি।', 404);
  }
  if (resource === 'settings') {
    const patch = {};
    if (body.shopName != null) patch.shopName = String(body.shopName).trim();
    if (body.pixelId != null) patch.pixelId = String(body.pixelId).trim();
    if (body.courier && typeof body.courier === 'object') {
      // Credentials are masked in API responses, so an empty submitted
      // credential means "unchanged" — never wipe a saved secret with
      // the masked empty string. Non-credential fields save as given.
      const merged = { ...(user.courier || {}) };
      for (const [k, v] of Object.entries(body.courier)) {
        if (COURIER_CREDENTIAL_KEYS.includes(k) && (v === '' || v == null)) continue;
        merged[k] = typeof v === 'string' ? v.trim() : v;
      }
      patch.courier = merged;
    }
    if (body.modules && typeof body.modules === 'object') {
      // Per-tenant module settings (Phase 6A: order protection).
      // Whitelisted keys only; toggles coerced to boolean, lists/text
      // length-capped so a bad client can't bloat the user record.
      const mods = { ...(user.modules || {}) };
      const p = body.modules.protection;
      if (p && typeof p === 'object') {
        const next = { ...(mods.protection || {}) };
        for (const k of ['enabled', 'numberValidation', 'cooldownEnabled']) {
          if (k in p) next[k] = !!p[k];
        }
        if ('cooldownHours' in p) {
          const n = Number(p.cooldownHours);
          next.cooldownHours = Number.isFinite(n) && n > 0 ? Math.min(72, Math.trunc(n)) : 3;
        }
        if ('supportPhone' in p) next.supportPhone = String(p.supportPhone || '').slice(0, 32);
        if ('popupMessage' in p) next.popupMessage = String(p.popupMessage || '').slice(0, 500);
        if ('blockedIps' in p) next.blockedIps = String(p.blockedIps || '').slice(0, 2000);
        if ('blockedPhones' in p) next.blockedPhones = String(p.blockedPhones || '').slice(0, 2000);
        mods.protection = next;
      }
      const inc = body.modules.incomplete;
      if (inc && typeof inc === 'object') {
        // Phase 6B: incomplete-orders module config. The bot token is
        // a secret: it is masked ('') in API responses, so an empty
        // submitted token means "keep the existing one" (the courier
        // pattern); an explicit null clears it.
        const next = { ...(mods.incomplete || {}) };
        for (const k of ['enabled', 'telegramAlertNewLead']) {
          if (k in inc) next[k] = !!inc[k];
        }
        if ('captureDelaySeconds' in inc) {
          const n = Number(inc.captureDelaySeconds);
          next.captureDelaySeconds = Number.isFinite(n) && n > 0 ? Math.min(300, Math.max(5, Math.trunc(n))) : 30;
        }
        if ('retentionDays' in inc) {
          const n = Number(inc.retentionDays);
          next.retentionDays = Number.isFinite(n) && n > 0 ? Math.min(365, Math.trunc(n)) : 30;
        }
        if ('whatsappTemplate' in inc) next.whatsappTemplate = String(inc.whatsappTemplate || '').slice(0, 1000);
        if ('businessWhatsapp' in inc) next.businessWhatsapp = String(inc.businessWhatsapp || '').slice(0, 32);
        if ('telegramChatId' in inc) next.telegramChatId = String(inc.telegramChatId || '').slice(0, 64);
        if ('telegramBotToken' in inc) {
          if (inc.telegramBotToken === null) next.telegramBotToken = '';
          else if (String(inc.telegramBotToken || '').trim()) {
            next.telegramBotToken = String(inc.telegramBotToken).trim().slice(0, 200);
          }
        }
        mods.incomplete = next;
      }
      const dash = body.modules.dashboard;
      if (dash && typeof dash === 'object' && 'theme' in dash) {
        // Phase 17: dashboard light/dark preference, stored on the
        // user record so it follows the account (light = default).
        mods.dashboard = { ...(mods.dashboard || {}), theme: cleanDashboardTheme(dash.theme) };
      }
      const site = body.modules.site;
      if (site && typeof site === 'object') {
        // Phase 21: site title + favicon (WordPress-style identity),
        // stored in modules.site — no new column. Whitelisted and
        // length-capped; unsafe favicon URLs never reach the
        // storefront head.
        mods.site = cleanSiteSettings(site, getSiteSettings(user));
      }
      patch.modules = mods;
    }
    return J({ user: publicUser(await updateUser(user.id, patch)) });
  }
  return err('পাওয়া যায়নি।', 404);
}

async function deleteHandler(req, { params }) {
  const user = await authed();
  if (!user) return err('লগইন করুন।', 401);
  const { resource } = await params;
  const { id } = await req.json().catch(() => ({}));
  if (resource === 'pages') {
    return (await deletePageForUser(id, user.id))
      ? J({ ok: true }) : err('পেজ পাওয়া যায়নি।', 404);
  }
  if (resource === 'products') {
    return (await deleteProductForUser(id, user.id))
      ? J({ ok: true }) : err('প্রোডাক্ট পাওয়া যায়নি।', 404);
  }
  if (resource === 'incomplete') {
    return (await deleteIncompleteLeadForUser(id, user.id))
      ? J({ ok: true }) : err('লিড পাওয়া যায়নি।', 404);
  }
  return err('পাওয়া যায়নি।', 404);
}

export const GET = guard(getHandler);

export const POST = guard(postHandler);

export const PATCH = guard(patchHandler);

export const DELETE = guard(deleteHandler);
