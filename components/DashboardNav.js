'use client';

// Tenant dashboard navigation (Phase 14) — a clone of the demo
// admin's SidebarNav mechanics (nextjs-landing-demo/app/admin/
// SidebarNav.js): WordPress-style groups where hovering (desktop)
// or the chevron (touch) opens a FLYOUT panel to the right, while
// inside a group's own section its children show INLINE below the
// parent with a '›' prefix and the flyout is suppressed.
//
// SaaS differences: Bangla labels are hard-coded (no i18n/roles),
// the menu carries SaaS-only Wallet, and badges show live pending
// counts (pending orders / pending incomplete leads — the SaaS has
// no per-account "seen" stamps like the demo, so the count source
// is the actionable pile itself, never a faked number).
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import {
  IconDashboard,
  IconOrders,
  IconProducts,
  IconPages,
  IconMedia,
  IconSettings,
  IconSite,
  IconTruck,
  IconPixel,
  IconLeads,
  IconShield,
  IconChevronDown,
  IconWallet,
} from '@/components/adminIcons';

export default function DashboardNav({
  ordersBadge = 0,
  incompleteBadge = 0,
  ordersPages = [],
}) {
  const pathname = usePathname() || '';
  const searchParams = useSearchParams();
  const currentPage = searchParams?.get('page') || '';
  // Flyout opened by click (touch): the group key, or null.
  const [openKey, setOpenKey] = useState(null);

  const groups = [
    {
      key: 'dashboard',
      href: '/dashboard',
      label: 'ড্যাশবোর্ড',
      icon: IconDashboard,
      exact: true,
    },
    {
      key: 'orders',
      href: '/dashboard/orders',
      label: 'অর্ডারসমূহ',
      icon: IconOrders,
      badge: ordersBadge,
      badgeTitle: `${ordersBadge}টি পেন্ডিং অর্ডার`,
      children: [
        { href: '/dashboard/orders', label: 'সব অর্ডার', page: '' },
        ...ordersPages.map((p) => ({
          href: `/dashboard/orders?page=${encodeURIComponent(p.slug)}`,
          label: p.name,
          count: p.count,
          page: p.slug,
        })),
      ],
    },
    {
      key: 'incomplete',
      href: '/dashboard/incomplete',
      label: 'অসম্পূর্ণ অর্ডার',
      icon: IconLeads,
      badge: incompleteBadge,
      badgeTitle: `${incompleteBadge}টি অপেক্ষমাণ লিড`,
    },
    {
      key: 'blocker',
      href: '/dashboard/blocker',
      label: 'ফেক অর্ডার ব্লকার',
      icon: IconShield,
    },
    {
      key: 'products',
      href: '/dashboard/products',
      label: 'প্রোডাক্ট',
      icon: IconProducts,
      children: [
        { href: '/dashboard/products', label: 'প্রোডাক্ট' },
        { href: '/dashboard/products/new', label: 'নতুন প্রোডাক্ট যোগ করুন' },
      ],
    },
    {
      key: 'pages',
      href: '/dashboard/pages',
      label: 'ল্যান্ডিং পেজসমূহ',
      icon: IconPages,
      children: [
        { href: '/dashboard/pages', label: 'সব পেজ' },
        { href: '/dashboard/pages/new', label: 'নতুন পেজ (টেমপ্লেট)' },
      ],
    },
    {
      key: 'media',
      href: '/dashboard/media',
      label: 'মিডিয়া',
      icon: IconMedia,
    },
    {
      key: 'courier',
      href: '/dashboard/courier',
      label: 'কুরিয়ার ইন্টিগ্রেশন',
      icon: IconTruck,
      children: [
        { href: '/dashboard/courier/steadfast', label: 'Steadfast' },
        { href: '/dashboard/courier/pathao', label: 'Pathao' },
      ],
    },
    {
      key: 'marketing',
      href: '/dashboard/marketing',
      label: 'পিক্সেল ও মার্কেটিং',
      icon: IconPixel,
    },
    {
      key: 'wallet',
      href: '/dashboard/wallet',
      label: 'ওয়ালেট',
      icon: IconWallet,
    },
    {
      key: 'settings',
      href: '/dashboard/settings',
      label: 'সেটিংস',
      icon: IconSettings,
    },
  ];

  function groupActive(g) {
    if (!g.children) {
      return g.exact
        ? pathname === g.href
        : pathname === g.href || pathname.startsWith(g.href + '/');
    }
    return g.children.some(
      (c) => pathname === c.href.split('?')[0] || pathname.startsWith(c.href.split('?')[0] + '/')
    ) || (g.href && (pathname === g.href || pathname.startsWith(g.href + '/')));
  }

  function childActive(g, c) {
    if (g.key === 'orders') {
      return pathname === '/dashboard/orders' && currentPage === (c.page || '');
    }
    const base = c.href.split('?')[0];
    // List children are exact-only so "new/edit" routes highlight
    // their own child, not the list (demo products behaviour).
    if (base === '/dashboard/products' || base === '/dashboard/pages') {
      return pathname === base;
    }
    return pathname === base || pathname.startsWith(base + '/');
  }

  function renderBadge(g) {
    if (!(g.badge > 0)) return null;
    return (
      <span className="nav-badge" title={g.badgeTitle || ''}>
        {g.badge.toLocaleString('bn-BD')}
      </span>
    );
  }

  function renderChild(g, c, flyout) {
    return (
      <Link
        key={(flyout ? 'f-' : 'i-') + c.href + (c.label || '')}
        href={c.href}
        className={
          (flyout ? 'sidebar-flyout-link' : 'sidebar-link sub') +
          (childActive(g, c) ? ' active' : '')
        }
      >
        {/* The '›' prefix lives on INLINE children only — flyout
            items are bare (demo Round 2, R6). */}
        {!flyout && (
          <span className="sidebar-child-arrow" aria-hidden="true">›</span>
        )}
        <span>{c.label}</span>
        {typeof c.count === 'number' && (
          <span className="nav-count">{c.count.toLocaleString('bn-BD')}</span>
        )}
      </Link>
    );
  }

  return (
    <nav className="sidebar-nav">
      {groups.map((g) => {
        const Icon = g.icon;
        const active = groupActive(g);
        if (!g.children) {
          return (
            <Link
              key={g.key}
              href={g.href}
              className={'sidebar-link' + (active ? ' active' : '')}
            >
              <Icon size={17} />
              <span>{g.label}</span>
              {renderBadge(g)}
            </Link>
          );
        }
        // Inside this section → children inline below the parent.
        // Otherwise the children live in the flyout, opened by
        // hover (CSS) or by the chevron (click/touch).
        const flyoutOpen = openKey === g.key;
        return (
          <div
            key={g.key}
            className={
              'sidebar-group' +
              (flyoutOpen ? ' open' : '') +
              (active ? ' has-active inline-open' : '')
            }
          >
            <div className="sidebar-group-head">
              <Link
                href={g.href}
                className={'sidebar-link sidebar-group-link' + (active ? ' active' : '')}
              >
                <Icon size={17} />
                <span>{g.label}</span>
                {renderBadge(g)}
              </Link>
              <button
                type="button"
                className="sidebar-chevron"
                aria-label={g.label}
                aria-expanded={flyoutOpen || active}
                onClick={() => setOpenKey(flyoutOpen ? '__none__' : g.key)}
              >
                <IconChevronDown size={15} />
              </button>
            </div>
            <div className="sidebar-children">
              {g.children.map((c) => renderChild(g, c, false))}
            </div>
            <div className="sidebar-flyout" aria-hidden={active}>
              <div className="sidebar-flyout-head">{g.label}</div>
              {g.children.map((c) => renderChild(g, c, true))}
            </div>
          </div>
        );
      })}
      <a href="/" className="sidebar-link">
        <IconSite size={17} />
        <span>সাইট দেখুন</span>
      </a>
    </nav>
  );
}
