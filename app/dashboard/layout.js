import { Suspense } from 'react';
import { requireTenantUser } from '@/lib/auth-server';
import {
  listPagesByUser, listOrdersByUser, listIncompleteLeadsByUser,
} from '@/lib/store';
import { priceWithPricing } from '@/lib/plans';
import { getSettings } from '@/lib/settings';
import { normalizeStatus } from '@/lib/order-status';
import SubscriptionBanner from '@/components/SubscriptionBanner';
import LogoutButton from '@/components/LogoutButton';
import DashboardNav from '@/components/DashboardNav';
import './dashboard.css';

export const dynamic = 'force-dynamic';

// Tenant dashboard shell (Phase 14 parity port): the demo admin's
// WordPress-style shell — 248px sticky dark sidebar (#141a26) +
// main column — scoped under .dash-shell so marketing/storefront
// CSS is untouched. SaaS-only pieces stay: wallet balance/monthly
// cost block, support block, announcement + subscription banner
// (a locked tenant must always reach the wallet), and live
// pending-count badges on Orders/Incomplete.
export default async function DashboardLayout({ children }) {
  const user = await requireTenantUser();
  const settings = await getSettings();
  const [pages, orders, leads] = await Promise.all([
    listPagesByUser(user.id),
    listOrdersByUser(user.id),
    listIncompleteLeadsByUser(user.id),
  ]);
  const monthlyPrice = priceWithPricing(settings.pricing, pages.length);
  const waDigits = settings.supportWhatsApp.replace(/\D/g, '');

  const ordersBadge = orders.filter((o) => normalizeStatus(o.status) === 'pending').length;
  const incompleteBadge = leads.filter((l) => l.status === 'pending').length;
  // Orders submenu: the tenant's own pages with per-page order
  // counts (demo: pages ticked in Settings; SaaS: own pages, capped).
  const ordersPages = pages.slice(0, 8).map((p) => ({
    slug: p.slug,
    name: p.title || p.slug,
    count: orders.filter((o) => o.pageId === p.id).length,
  }));

  return (
    <div className="dash-shell">
      <aside className="dash-sidebar">
        <div className="sidebar-brand">
          {user.shopName || 'আমার শপ'}
          <span>{user.email}</span>
        </div>
        <Suspense fallback={null}>
          <DashboardNav
            ordersBadge={ordersBadge}
            incompleteBadge={incompleteBadge}
            ordersPages={ordersPages}
          />
        </Suspense>
        <div className="sidebar-meta">
          <div>ওয়ালেট ব্যালেন্স: <b>৳{user.walletBalance.toLocaleString('bn-BD')}</b></div>
          <div>মাসিক খরচ: <b>৳{monthlyPrice.toLocaleString('bn-BD')}</b></div>
        </div>
        {(settings.supportPhone || settings.supportWhatsApp) && (
          <div className="sidebar-support">
            <div className="sidebar-support-title">সাপোর্ট</div>
            {settings.supportPhone && (
              <div>📞 <a href={`tel:${settings.supportPhone}`}>{settings.supportPhone}</a></div>
            )}
            {settings.supportWhatsApp && (
              <div>
                💬{' '}
                <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer">
                  WhatsApp: {settings.supportWhatsApp}
                </a>
              </div>
            )}
          </div>
        )}
        <div className="sidebar-footer">
          <LogoutButton />
        </div>
      </aside>
      <main className="dash-main">
        {settings.announcement && <div className="banner amber">📢 {settings.announcement}</div>}
        <SubscriptionBanner user={user} monthlyPrice={monthlyPrice} />
        {children}
      </main>
    </div>
  );
}
