import { NextResponse } from 'next/server';
import { isSuperAuthed, publicUser } from '@/lib/auth-server';
import {
  listAllUsers, listAllPages, listAllOrders, listAllDeposits, countPagesByUser,
} from '@/lib/store';
import { getSubscriptionStatus } from '@/lib/billing';
import { getSettings } from '@/lib/settings';

const DAY = 86400000;

export async function GET() {
  if (!(await isSuperAuthed())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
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
  const settings = await getSettings();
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
  return NextResponse.json({
    stats: {
      users: users.length,
      pages: allPages.length,
      orders: (await listAllOrders()).length,
      walletTotal: users.reduce((s, u) => s + u.walletBalance, 0),
      pendingDeposits: deposits.filter((d) => d.status === 'pending').length,
      expiringSoon,
      monthDepositTotal: monthDeposits.reduce((s, d) => s + d.amount, 0),
      monthDepositCount: monthDeposits.length,
    },
    settings: {
      pricing: settings.pricing,
      pricingUpdatedAt: settings.pricingUpdatedAt,
      supportPhone: settings.supportPhone,
      supportWhatsApp: settings.supportWhatsApp,
      announcement: settings.announcement,
      registrationOpen: settings.registrationOpen,
    },
    users: await Promise.all(users.map(async (u) => ({
      ...publicUser(u),
      pageCount: await countPagesByUser(u.id),
      status: getSubscriptionStatus(u),
    }))),
    deposits: deposits.map((d) => ({
      ...d,
      userEmail: users.find((u) => u.id === d.userId)?.email || '',
    })),
    customDomains,
  });
}
