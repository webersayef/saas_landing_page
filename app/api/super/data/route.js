// Super-area data (Phase 8: permission-gated sections). The session
// says WHO is asking (master or a named admin) and what they may see:
//   stats          → `overview`
//   settings       → `pricing` or `settings`
//   users          → `usersView` or `users`
//   deposits       → `deposits`
//   customDomains  → `domains`
//   admins+activity→ `admins`
// Sections a session may not see come back empty/null — the data is
// never sent, not merely hidden in the UI. `me` is always present so
// the page can gate its cards and show who is logged in. The master
// session holds every permission, so the master response is exactly
// what it was before Phase 8 (plus `me`/`admins`/`activity`).
import { NextResponse } from 'next/server';
import { getSuperSession, publicUser } from '@/lib/auth-server';
import {
  listAllUsers, listAllPages, listAllOrders, listAllDeposits, countPagesByUser,
  listAdmins, listAdminActivity,
} from '@/lib/store';
import { getSubscriptionStatus } from '@/lib/billing';
import { getSettings, listDemoOrders, listPlanPayments } from '@/lib/settings';
import { otpEnabled, emailVerificationRequired } from '@/lib/auth-flow';
import { TEMPLATES } from '@/lib/templates';
import { hasPermission, publicAdmin, PERMISSION_LABELS, ROLE_PRESETS } from '@/lib/admins';

const DAY = 86400000;

export async function GET() {
  const session = await getSuperSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const can = (p) => hasPermission(session, p);
  const users = await listAllUsers();
  const deposits = await listAllDeposits();
  const now = Date.now();
  // Expiring within 7 days: not suspended, due date in [now, now+7d].
  const expiringSoon = users.filter((u) => {
    if (u.suspended) return false;
    const left = new Date(u.paidThrough).getTime() - now;
    return left >= 0 && left <= 7 * DAY;
  }).length;
  // This month's approved deposits (server-local calendar month).
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthDeposits = deposits.filter(
    (d) => d.status === 'approved' && new Date(d.createdAt) >= monthStart,
  );
  const allPages = await listAllPages();
  // Phase 7: every connected custom domain (pending first) — without a
  // Vercel API token these must be added to the Vercel project by hand,
  // so the owner works from this list.
  const customDomains = allPages
    .filter((p) => p.customDomain?.hostname)
    .map((p) => ({
      hostname: p.customDomain.hostname,
      status: p.customDomain.status,
      addedAt: p.customDomain.addedAt || null,
      lastCheckedAt: p.customDomain.lastCheckedAt || null,
      pageTitle: p.title,
      slug: p.slug,
      userEmail: users.find((u) => u.id === p.userId)?.email || '',
    }))
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'pending' ? -1 : 1));
  const settings = can('pricing') || can('settings') ? await getSettings() : null;
  return NextResponse.json({
    me: {
      kind: session.kind,
      name: session.name,
      email: session.email,
      role: session.role || null,
      permissions: session.permissions,
    },
    stats: can('overview') ? {
      users: users.length,
      pages: allPages.length,
      orders: (await listAllOrders()).length,
      walletTotal: users.reduce((s, u) => s + u.walletBalance, 0),
      pendingDeposits: deposits.filter((d) => d.status === 'pending').length,
      pendingPlanPayments: (await listPlanPayments()).filter((x) => x.status === 'pending').length,
      expiringSoon,
      monthDepositTotal: monthDeposits.reduce((s, d) => s + d.amount, 0),
      monthDepositCount: monthDeposits.length,
    } : null,
    otp: { enabled: otpEnabled(), required: emailVerificationRequired(), resend: !!process.env.RESEND_API_KEY },
    settings: settings ? {
      pricing: settings.pricing,
      pricingUpdatedAt: settings.pricingUpdatedAt,
      supportPhone: settings.supportPhone,
      supportWhatsApp: settings.supportWhatsApp,
      announcement: settings.announcement,
      registrationOpen: settings.registrationOpen,
      demoTemplates: settings.demoTemplates,
      packages: settings.packages,
      paymentNumbers: settings.paymentNumbers,
      legalPages: settings.legalPages,
    } : null,
    // Phase 40: demo orders + importable template options for the
    // demo-template manager (settings permission).
    demoOrders: can('settings') ? await listDemoOrders() : null,
    planPayments: can('deposits') ? await listPlanPayments() : null,
    templateOptions: can('settings')
      ? TEMPLATES.filter((t) => !t.hiddenFromPicker).map((t) => ({ id: t.id, name: t.name }))
      : null,
    users: (can('usersView') || can('users')) ? await Promise.all(users.map(async (u) => ({
      ...publicUser(u),
      pageCount: await countPagesByUser(u.id),
      status: getSubscriptionStatus(u),
    }))) : [],
    deposits: can('deposits') ? deposits.map((d) => ({
      ...d,
      userEmail: users.find((u) => u.id === d.userId)?.email || '',
    })) : [],
    customDomains: can('domains') ? customDomains : [],
    admins: can('admins') ? (await listAdmins()).map(publicAdmin) : null,
    activity: can('admins') ? await listAdminActivity(30) : null,
    // Labels/presets for the admin-management UI (the client page must
    // not import lib/admins.js — it would pull the store into the
    // browser bundle).
    adminMeta: can('admins') ? { permissionLabels: PERMISSION_LABELS, rolePresets: ROLE_PRESETS } : null,
  });
}
