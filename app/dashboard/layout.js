import { Suspense } from 'react';
import { requireTenantUser } from '@/lib/auth-server';
import {
  listPagesByUser, listOrdersByUser, listIncompleteLeadsByUser,
} from '@/lib/store';
import { priceWithPricing } from '@/lib/plans';
import { effectivePlan, orderUsage } from '@/lib/packages';
import { getSettings } from '@/lib/settings';
import { normalizeStatus } from '@/lib/order-status';
import SubscriptionBanner from '@/components/SubscriptionBanner';
import DashboardNav from '@/components/DashboardNav';
import { getDashboardTheme } from '@/lib/dashboard-theme';
import { getDashboardLanguage } from '@/lib/i18n';
import DashboardLanguage from '@/components/DashboardLanguage';
import './dashboard.css';

export const dynamic = 'force-dynamic';

// Tenant dashboard shell (Phase 17): the owner's own light sidebar
// (reference/owner-sidebar-light.html) implemented in
// components/DashboardNav.js — white 264px sidebar collapsing to a
// 76px icon rail, purple→magenta brand gradient, accordion
// submenus, badges, tooltips and his mobile overlay behaviour,
// scoped under .dash-shell. SaaS pieces stay reachable in the
// sidebar footer: shop name/email, wallet balance/monthly cost,
// support contacts and logout; announcement + subscription banner
// stay in the main column (a locked tenant must always reach the
// wallet — no gating here).
export default async function DashboardLayout({ children }) {
  // Phase 17 perf: independent server queries run in parallel —
  // the layout previously awaited user, then settings, then the
  // badge lists, serialising 3 Supabase round-trips per navigation.
  const [user, settings] = await Promise.all([
    requireTenantUser(),
    getSettings(),
  ]);
  const [pages, orders, leads] = await Promise.all([
    listPagesByUser(user.id),
    listOrdersByUser(user.id),
    listIncompleteLeadsByUser(user.id),
  ]);
  const plan = effectivePlan(user, settings.packages, pages.length);
  const usage = orderUsage(user, orders, plan);
  const monthlyPrice = plan?.price
    ?? priceWithPricing(settings.pricing, pages.length);

  const ordersBadge = orders.filter((o) => normalizeStatus(o.status) === 'pending').length;
  const incompleteBadge = leads.filter((l) => l.status === 'pending').length;
  // Orders submenu: the tenant's own pages with per-page order counts.
  const ordersPages = pages.slice(0, 8).map((p) => ({
    slug: p.slug,
    name: p.title || p.slug,
    count: orders.filter((o) => o.pageId === p.id).length,
  }));

  return (
    <Suspense fallback={null}>
      <DashboardNav
        ordersBadge={ordersBadge}
        incompleteBadge={incompleteBadge}
        ordersPages={ordersPages}
        shopName={user.shopName || ''}
        email={user.email || ''}
        walletBalance={user.walletBalance}
        monthlyPrice={monthlyPrice}
        supportPhone={settings.supportPhone || ''}
        supportWhatsApp={settings.supportWhatsApp || ''}
        initialTheme={getDashboardTheme(user)}
      >
        <DashboardLanguage initialLanguage={getDashboardLanguage(user)} />
        {settings.announcement && <div className="banner amber">{settings.announcement}</div>}
        <SubscriptionBanner user={user} monthlyPrice={monthlyPrice} />
        {(usage.warning || usage.blocked) && (
          <a href="/dashboard/wallet#packages" className="order-limit-badge" role="alert">
            <span className="order-limit-dot" aria-hidden="true" />
            {usage.blocked
              ? 'অর্ডার লিমিট শেষ — নতুন অর্ডার বন্ধ, আপগ্রেড করুন'
              : `অর্ডার লিমিট প্রায় শেষ (${usage.used}/${usage.limit}, আর ${Math.max(0, usage.hardLimit - usage.used)}টি) — আপগ্রেড করুন`}
          </a>
        )}
        {children}
      </DashboardNav>
    </Suspense>
  );
}
