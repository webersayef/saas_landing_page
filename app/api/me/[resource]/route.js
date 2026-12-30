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
import { cleanProductInput, productSlugify, uniqueProductSlug, productSlugTaken } from '@/lib/products';
import { cleanDeliveryInput } from '@/lib/checkout';
import { buildSections, templateDesignDefaults, uniqueSlug, slugify } from '@/lib/templates';
import { RESERVED_SUBDOMAINS } from '@/lib/subdomain';
import { sanitizeSections } from '@/lib/page-sections';
import { getSubscriptionStatus } from '@/lib/billing';
import { priceWithPricing } from '@/lib/plans';
import { getEffectivePricing, getSettings, listPlanPayments } from '@/lib/settings';
import { effectivePlan, pageLimitState } from '@/lib/packages';
import { planStateFor, submitPlanPayment, maybeMarkCountedForStatus } from '@/lib/subscription';
import { piprapayConfig } from '@/lib/piprapay';
import { cleanDashboardTheme, DASHBOARD_THEME_VERSION } from '@/lib/dashboard-theme';
import { cleanDashboardLanguage } from '@/lib/i18n';
import { cleanPageDesign } from '@/lib/page-design';
import { getSiteSettings, cleanSiteSettings } from '@/lib/site-settings';
import {
  getMarketingSettings, cleanMarketingSettings, sendCapiTestEvent,
  maybeSendConfirmedPurchase, sendTikTokTestEvent,
} from '@/lib/marketing';
import { getOrderByIdForUser } from '@/lib/store';
import { normalizeStatus } from '@/lib/order-status';
import { cleanCourierEnabledProviders } from '@/lib/integration-settings';
import { maybeAutoSendCourier } from '@/lib/courier';
import { checkSlugAvailability } from '@/lib/slug-check';
import {
  listMyTemplates, makeMyTemplate, addMyTemplate, removeMyTemplate,
  publicMyTemplate, MY_TEMPLATE_CAP,
} from '@/lib/my-templates';
import { getPageByIdForUser as getOwnPage, newId } from '@/lib/store';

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
      monthlyPrice: (await planStateFor(user)).plan?.price
        ?? priceWithPricing(await getEffectivePricing(), pages.length),
      plan: (await planStateFor(user)).plan,
      usage: (await planStateFor(user)).usage,
      recentOrders: orders.slice(0, 5),
    });
  }
  if (resource === 'pages') return J({ pages: await listPagesByUser(user.id), plan: (await planStateFor(user)).plan });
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
    const state = await planStateFor(user);
    const payments = (await listPlanPayments())
      .filter((x) => x.userId === user.id);
    return J({
      balance: user.walletBalance,
      deposits: await listDepositsByUser(user.id),
      ledger: await listLedgerByUser(user.id),
      plan: state.plan, usage: state.usage, pageCount: state.pageCount,
      packages: state.packages, paymentNumbers: state.paymentNumbers,
      planPayments: payments,
      piprapayEnabled: piprapayConfig().enabled,
    });
  }
  if (resource === 'settings') return J({ user: publicUser(user) });
  if (resource === 'slug-check') {
    // Phase 41: live subdomain availability while typing.
    const url = new URL(req.url);
    const excludeId = url.searchParams.get('excludePageId') || null;
    const result = await checkSlugAvailability(
      url.searchParams.get('slug') || '',
      async (s) => {
        const clash = await getPageBySlug(s);
        return !!(clash && clash.id !== excludeId);
      },
    );
    return J(result);
  }
  if (resource === 'product-slug-check') {
    // Phase 53: live product-link availability while typing —
    // unique within the seller's own shop, suggestions when taken.
    const url = new URL(req.url);
    const slug = productSlugify(url.searchParams.get('slug') || '');
    const excludeId = url.searchParams.get('excludeId') || null;
    if (!slug) return J({ slug: '', available: false, reason: 'empty', suggestions: [] });
    const mine = await listProductsByUser(user.id);
    if (!productSlugTaken(mine, slug, excludeId)) {
      return J({ slug, available: true, reason: 'ok', suggestions: [] });
    }
    const suggestions = [];
    for (let i = 2; suggestions.length < 3 && i < 50; i++) {
      const cand = `${slug}-${i}`;
      if (!productSlugTaken(mine, cand, excludeId)) suggestions.push(cand);
    }
    return J({ slug, available: false, reason: 'taken', suggestions });
  }
  if (resource === 'my-templates') {
    return J({ templates: listMyTemplates(user).map(publicMyTemplate) });
  }
  return err('পাওয়া যায়নি।', 404);
}

async function postHandler(req, { params }) {
  const user = await authed();
  if (!user) return err('লগইন করুন।', 401);
  const { resource } = await params;
  const body = await req.json().catch(() => ({}));

  if (resource === 'pages') {
    // Phase 42: page limit by plan — create AND duplicate (duplicate
    // is this same POST with autoSlug) block with an upgrade prompt.
    {
      const settings = await getSettings();
      const existing = await listPagesByUser(user.id);
      const plan = effectivePlan(user, settings.packages, existing.length);
      const gate = pageLimitState(plan, existing.length);
      if (!gate.allowed) {
        return J({
          error: plan
            ? `আপনার প্যাকেজে সর্বোচ্চ ${String(plan.pages).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d])}টা পেজ রাখা যাবে — নতুন পেজ বানাতে প্যাকেজ আপগ্রেড করুন।`
            : 'আপনার প্লান বেছে নিন।',
          code: plan ? 'PAGE_LIMIT' : 'NO_PLAN', upgradeUrl: '/dashboard/wallet#packages',
          plan, pageCount: existing.length,
        }, { status: 403 });
      }
    }
    // 1-click create: template + product + shop name → live page.
    const title = String(body.title || user.shopName || 'আমার শপ').trim();
    // Phase 41: no silent -2. A taken/reserved link name is an
    // error with suggestions (the UI checks live while typing);
    // only an explicit autoSlug (duplicate flow) may suffix.
    let slug;
    if (body.autoSlug) {
      slug = await uniqueSlug(body.slug || title, async (s) => !!(await getPageBySlug(s)));
    } else {
      const check = await checkSlugAvailability(body.slug || title,
        async (s) => !!(await getPageBySlug(s)));
      if (!check.available) {
        return J({
          error: check.reason === 'reserved'
            ? 'এই লিংকের নামটি সংরক্ষিত — অন্য নাম দিন।'
            : 'এই লিংকের নাম অন্য পেজে ব্যবহৃত হচ্ছে — অন্য নাম দিন।',
          slugCheck: check,
        }, { status: 409 });
      }
      slug = check.slug;
    }
    const myTpl = body.myTemplateId
      ? listMyTemplates(user).find((x) => x.id === body.myTemplateId) || null
      : null;
    if (body.myTemplateId && !myTpl) return err('আমার টেমপ্লেট পাওয়া যায়নি।', 404);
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
      templateId: myTpl ? myTpl.templateId : (body.templateId || 'classic-sales'),
      productId: product?.id || null,
      productIds, delivery,
      // Phase 37: imported design templates start with page +
      // checkout theme in the template's accent (preview match).
      design: body.design !== undefined
        ? cleanPageDesign(body.design)
        : myTpl
          ? (myTpl.design ? cleanPageDesign(myTpl.design) : null)
          : (templateDesignDefaults(body.templateId || 'classic-sales')
            ? cleanPageDesign(templateDesignDefaults(body.templateId || 'classic-sales'))
            : null),
      sections: myTpl
        ? sanitizeSections(structuredClone(myTpl.sections || []))
        : buildSections(body.templateId || 'classic-sales', firstProduct),
    });
    return J({ page });
  }
  if (resource === 'my-templates') {
    // Phase 41: save one of the tenant's own pages as a template.
    const page = body.pageId ? await getOwnPage(String(body.pageId), user.id) : null;
    if (!page) return err('পেজ পাওয়া যায়নি।', 404);
    const tpl = makeMyTemplate({ id: newId(), name: body.name, page });
    const next = addMyTemplate(user, tpl);
    if (!next) return err(`সর্বোচ্চ ${MY_TEMPLATE_CAP}টি টেমপ্লেট রাখা যাবে — আগে একটি মুছুন।`);
    await updateUser(user.id, { modules: { ...(user.modules || {}), myTemplates: next } });
    return J({ template: publicMyTemplate(tpl) });
  }
  if (resource === 'products') {
    // Phase 9: the full product form — validated by lib/products.js
    // (gallery/variants/stock caps, integer taka) before the store.
    const v = cleanProductInput(body);
    if (!v.ok) return err(v.error);
    // Phase 53 slug: typed slug must be free in this shop; blank
    // auto-derives from the title's Latin words ('product' when the
    // title is Bangla-only) and is suffixed until free.
    const mine = await listProductsByUser(user.id);
    if (v.product.slug && productSlugTaken(mine, v.product.slug)) {
      return err(`"${v.product.slug}" লিংকটা আপনার আরেকটা প্রোডাক্টে ব্যবহার হয়েছে — অন্য লিংক দিন, যেমন: ${uniqueProductSlug(mine, v.product.slug)}`);
    }
    if (!v.product.slug) v.product.slug = uniqueProductSlug(mine, v.product.name);
    return J({ product: await createProduct({ userId: user.id, ...v.product }) });
  }
  if (resource === 'marketing-test') {
    // Phase 22: send a Meta test Purchase (test_event_code) so the
    // seller can verify Pixel ID + Access Token in Events Manager.
    try {
      if (body.provider === 'tiktok') {
        await sendTikTokTestEvent(user, body.testEventCode);
        return J({ ok: true, message: 'টেস্ট ইভেন্ট পাঠানো হয়েছে — TikTok Events Manager-এর Test Events-এ দেখুন।' });
      }
      await sendCapiTestEvent(user, body.testEventCode);
      return J({ ok: true, message: 'টেস্ট ইভেন্ট পাঠানো হয়েছে — Meta Events Manager-এর Test Events-এ দেখুন।' });
    } catch (e) {
      return err(e.message || 'টেস্ট ইভেন্ট পাঠানো যায়নি।');
    }
  }
  if (resource === 'package-payment') {
    const r = await submitPlanPayment(user, body);
    if (!r.ok) return err(r.error);
    return J({ payment: r.payment });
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
    if (body.slug !== undefined) {
      // Phase 29: URL/slug setting (সেটিংস screen). Normalised the
      // same way creation does; reserved subdomains and another
      // page's slug are rejected, never silently suffixed.
      if (!String(body.slug || '').trim()) return err('লিংকের নাম দিন।');
      const slug = slugify(body.slug);
      if (RESERVED_SUBDOMAINS.has(slug)) {
        return err('এই লিংকের নামটি সংরক্ষিত — অন্য নাম দিন।');
      }
      const clash = await getPageBySlug(slug);
      if (clash && clash.id !== body.id) {
        return err('এই লিংকের নাম অন্য পেজে ব্যবহৃত হচ্ছে — অন্য নাম দিন।');
      }
      patch.slug = slug;
    }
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
    // Phase 53 slug on edit: blank keeps the existing link (never
    // wipes it); a changed slug must be free in this shop.
    if (v.product.slug !== undefined) {
      if (!v.product.slug) delete v.product.slug;
      else {
        const mine = await listProductsByUser(user.id);
        if (productSlugTaken(mine, v.product.slug, body.id)) {
          return err(`"${v.product.slug}" লিংকটা আপনার আরেকটা প্রোডাক্টে ব্যবহার হয়েছে — অন্য লিংক দিন, যেমন: ${uniqueProductSlug(mine, v.product.slug, body.id)}`);
        }
      }
    }
    const product = await updateProductForUser(body.id, user.id, v.product);
    return product ? J({ product }) : err('প্রোডাক্ট পাওয়া যায়নি।', 404);
  }
  if (resource === 'orders') {
    const before = body.id ? await getOrderByIdForUser(String(body.id), user.id) : null;
    const order = await updateOrderStatusForUser(body.id, user.id, String(body.status || 'pending'));
    if (!order) return err('অর্ডার পাওয়া যায়নি।', 404);
    // Phase 22 confirmed-purchase mode: first arrival at processing
    // (the seller's confirm) fires the server CAPI Purchase, once.
    // Bulk status changes loop through this same PATCH, so they are
    // covered. Never blocks the status change itself.
    const confirmedNow = normalizeStatus(order.status) === 'processing'
      && !['processing', 'shipped', 'delivered', 'completed']
        .includes(normalizeStatus(before?.status));
    await maybeMarkCountedForStatus(user.id, order);
    if (confirmedNow) {
      await maybeSendConfirmedPurchase(user, order).catch(() => {});
      // Phase 23: auto-send to the default courier on confirm, when
      // the seller enabled it in Courier Integration.
      await maybeAutoSendCourier(user, order).catch(() => {});
    }
    return J({ order });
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
      // the masked empty string. Phase 23: whitelisted keys only, and
      // enabledProviders merges per provider so saving one courier
      // tab can never reset another tab's enable state.
      const merged = { ...(user.courier || {}) };
      const COURIER_KEYS = [
        ...COURIER_CREDENTIAL_KEYS,
        'pathaoStoreId', 'pathaoDefaultCityId', 'pathaoDefaultZoneId',
        'pathaoDefaultAreaId', 'redxPickupStoreId', 'redxDefaultAreaId',
        'redxDefaultAreaName', 'carrybeeStoreId', 'paperflyUsername',
        'paperflyStoreName', 'note',
      ];
      for (const k of COURIER_KEYS) {
        if (!(k in body.courier)) continue;
        const v = body.courier[k];
        if (COURIER_CREDENTIAL_KEYS.includes(k) && (v === '' || v == null)) continue;
        merged[k] = String(v ?? '').trim().slice(0, k === 'note' ? 1000 : 500);
      }
      if ('enabledProviders' in body.courier) {
        merged.enabledProviders = cleanCourierEnabledProviders(
          body.courier.enabledProviders, merged.enabledProviders,
        );
      }
      if ('defaultProvider' in body.courier) {
        merged.defaultProvider = ['steadfast', 'pathao', 'redx', 'carrybee', 'paperfly']
          .includes(body.courier.defaultProvider)
          ? body.courier.defaultProvider : '';
      }
      if ('autoSendOnConfirm' in body.courier) {
        merged.autoSendOnConfirm = Boolean(body.courier.autoSendOnConfirm);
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
      if (dash && typeof dash === 'object' && ('theme' in dash || 'language' in dash)) {
        // Phase 17/24/74: dashboard menu-theme + language
        // preferences, stored on the user record so they follow
        // the account (black menu + Bangla = defaults). Partial:
        // saving one never wipes the other. A theme pick stamps
        // the current themeVersion so it sticks (see
        // lib/dashboard-theme.js).
        mods.dashboard = { ...(mods.dashboard || {}) };
        if ('theme' in dash) {
          mods.dashboard.theme = cleanDashboardTheme(dash.theme);
          mods.dashboard.themeVersion = DASHBOARD_THEME_VERSION;
        }
        if ('language' in dash) mods.dashboard.language = cleanDashboardLanguage(dash.language);
      }
      const site = body.modules.site;
      if (site && typeof site === 'object') {
        // Phase 21: site title + favicon (WordPress-style identity),
        // stored in modules.site — no new column. Whitelisted and
        // length-capped; unsafe favicon URLs never reach the
        // storefront head.
        mods.site = cleanSiteSettings(site, getSiteSettings(user));
      }
      const mkt = body.modules.marketing;
      if (mkt && typeof mkt === 'object') {
        // Phase 22: professional pixel settings. The CAPI token is
        // masked in responses — blank keeps, null clears (cleaner
        // enforces it); GTM/TikTok ids are whitelist-cleaned.
        mods.marketing = cleanMarketingSettings(mkt, getMarketingSettings(user));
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
  if (resource === 'my-templates') {
    const next = removeMyTemplate(user, id);
    if (!next) return err('টেমপ্লেট পাওয়া যায়নি।', 404);
    await updateUser(user.id, { modules: { ...(user.modules || {}), myTemplates: next } });
    return J({ ok: true });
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
