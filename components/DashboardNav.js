'use client';

// Tenant dashboard sidebar (Phase 17) — implemented from the
// owner's own supplied code (reference/owner-sidebar-light.html):
// light theme, purple→magenta brand gradient, 264px expanded ↔
// 76px collapsed icon rail with the circular edge collapse button,
// section labels, accordion submenus (tree line + dots + staggered
// item animation), gradient active indicator, soft/solid badges
// (badge becomes a dot when collapsed), collapsed tooltips,
// localStorage-persisted collapse state, and his mobile behaviour
// (≤900px: expanded = overlay with blur backdrop, collapsed = icon
// rail; outside tap / selecting an item collapses). His `body`
// class is adapted to the .dash-shell wrapper so the styles stay
// scoped to the dashboard. Menu structure is the SaaS's real one;
// shop/email/wallet/support/logout live in the sidebar footer.
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  IconWallet,
  IconChevronRight,
  IconPhone,
  IconChat,
} from '@/components/adminIcons';
import LogoutButton from '@/components/LogoutButton';
import { cleanDashboardTheme } from '@/lib/dashboard-theme';
import { isEditorPath } from '@/lib/editor-route';

const COLLAPSE_KEY = 'sb-collapsed';

export default function DashboardNav({
  ordersBadge = 0,
  incompleteBadge = 0,
  ordersPages = [],
  shopName = '',
  email = '',
  walletBalance = 0,
  monthlyPrice = 0,
  supportPhone = '',
  supportWhatsApp = '',
  initialTheme = 'light',
  children,
}) {
  const pathname = usePathname() || '';
  const searchParams = useSearchParams();
  const currentPage = searchParams?.get('page') || '';
  const currentTab = searchParams?.get('tab') || '';
  // In-page tab switches use history.replaceState (no RSC refetch /
  // skeleton flash), which useSearchParams cannot see — the pages
  // screen broadcasts the change so the submenu highlight follows.
  const [tabOverride, setTabOverride] = useState(null);
  const effectiveTab = tabOverride ?? currentTab;
  // Phase 34 (owner): the editor opens with the sidebar collapsed
  // to the icon rail by default (not removed) — panel + canvas get
  // the rest of the screen. Other routes keep the saved state.
  const isEditor = isEditorPath(pathname);
  const [collapsed, setCollapsedState] = useState(() => isEditorPath(pathname));
  const [openKey, setOpenKey] = useState(null);
  const [tip, setTip] = useState(null);
  const [theme, setTheme] = useState(() => cleanDashboardTheme(initialTheme));
  const scrollRef = useRef(null);

  const sections = useMemo(() => [
    {
      label: 'ওয়েবসাইট',
      items: [
        {
          key: 'pages',
          href: '/dashboard/pages',
          label: 'ল্যান্ডিং পেজসমূহ',
          icon: IconPages,
          addHref: '/dashboard/pages/new',
          addLabel: 'নতুন ল্যান্ডিং পেজ যোগ করুন',
          listLabel: 'সব ল্যান্ডিং পেজ',
        },
        { key: 'site', href: '/', label: 'সাইট দেখুন', icon: IconSite, external: true },
      ],
    },
    {
      label: 'ড্যাশবোর্ড',
      items: [
        { key: 'dashboard', href: '/dashboard', label: 'ড্যাশবোর্ড', icon: IconDashboard, exact: true },
        {
          key: 'orders',
          href: '/dashboard/orders',
          label: 'অর্ডারসমূহ',
          icon: IconOrders,
          badge: ordersBadge,
          badgeSolid: true,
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
          key: 'products',
          href: '/dashboard/products',
          label: 'প্রোডাক্ট',
          icon: IconProducts,
          addHref: '/dashboard/products/new',
          addLabel: 'নতুন প্রোডাক্ট যোগ করুন',
          listLabel: 'প্রোডাক্ট',
        },
        { key: 'media', href: '/dashboard/media', label: 'মিডিয়া', icon: IconMedia },
      ],
    },
    {
      label: 'টুলস',
      items: [
        { key: 'blocker', href: '/dashboard/blocker', label: 'ফেক অর্ডার ব্লকার', icon: IconShield },
        {
          key: 'courier',
          href: '/dashboard/courier',
          label: 'কুরিয়ার ইন্টিগ্রেশন',
          icon: IconTruck,
          children: [
            { href: '/dashboard/courier?tab=steadfast', label: 'Steadfast', tab: 'steadfast' },
            { href: '/dashboard/courier?tab=pathao', label: 'Pathao', tab: 'pathao' },
            { href: '/dashboard/courier?tab=redx', label: 'RedX', tab: 'redx' },
          ],
        },
        {
          key: 'marketing',
          href: '/dashboard/marketing',
          label: 'পিক্সেল ও মার্কেটিং',
          icon: IconPixel,
          children: [
            { href: '/dashboard/marketing?tab=facebook', label: 'Facebook Pixel', tab: 'facebook' },
            { href: '/dashboard/marketing?tab=gtm', label: 'Google Tag Manager', tab: 'gtm' },
            { href: '/dashboard/marketing?tab=tiktok', label: 'TikTok Pixel', tab: 'tiktok' },
          ],
        },
      ],
    },
    {
      label: 'অ্যাকাউন্ট',
      items: [
        { key: 'package', href: '/dashboard/wallet#packages', label: 'আপনার প্যাকেজ', icon: IconWallet },
        { key: 'wallet', href: '/dashboard/wallet', label: 'ওয়ালেট', icon: IconWallet },
        { key: 'settings', href: '/dashboard/settings', label: 'সেটিংস', icon: IconSettings },
      ],
    },
  ], [ordersBadge, incompleteBadge, ordersPages]);

  function childActive(item, child) {
    if (item.key === 'orders') {
      return pathname === '/dashboard/orders' && currentPage === (child.page || '');
    }
    const base = child.href.split('?')[0];
    if (child.tab) {
      // Phase 21/23: tab children light up only on their own tab
      // (no ?tab= means that screen's default tab).
      const defaults = {
        '/dashboard/pages': 'pages',
        '/dashboard/courier': 'steadfast',
        '/dashboard/marketing': 'facebook',
      };
      return pathname === base && (effectiveTab || defaults[base] || '') === child.tab;
    }
    if (base === '/dashboard/products' || base === '/dashboard/pages' || base === '/dashboard/courier') {
      return pathname === base;
    }
    return pathname === base || pathname.startsWith(base + '/');
  }

  function itemActive(item) {
    if (item.external) return false;
    if (item.children) return item.children.some((c) => childActive(item, c));
    return item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(item.href + '/');
  }

  const activeParentKey = useMemo(() => {
    for (const section of sections) {
      for (const item of section.items) {
        if (item.children && item.children.some((c) => childActive(item, c))) return item.key;
        if (item.addHref && (pathname === item.href || pathname.startsWith(item.href + '/'))) return item.key;
      }
    }
    return null;
    // childActive reads pathname/currentPage from closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, pathname, currentPage, effectiveTab]);

  // Default expanded; a previously saved collapse state is restored
  // (owner's code: localStorage 'sb-collapsed'). Phase 34: entering
  // the editor collapses to the icon rail WITHOUT overwriting the
  // saved dashboard preference; leaving restores it. The collapse
  // button still expands the menu inside the editor if wanted.
  useEffect(() => {
    if (isEditor) { setCollapsedState(true); return; }
    try {
      setCollapsedState(localStorage.getItem(COLLAPSE_KEY) === '1');
    } catch { setCollapsedState(false); }
  }, [isEditor]);

  // Settings saves the theme server-side and broadcasts it so the
  // shell repaints instantly without a reload.
  useEffect(() => {
    const onTheme = (e) => setTheme(cleanDashboardTheme(e.detail));
    window.addEventListener('funnelbd:dashboard-theme', onTheme);
    return () => window.removeEventListener('funnelbd:dashboard-theme', onTheme);
  }, []);

  useEffect(() => {
    const onTab = (e) => setTabOverride(e.detail || 'pages');
    window.addEventListener('funnelbd:pages-tab', onTab);
    return () => window.removeEventListener('funnelbd:pages-tab', onTab);
  }, []);
  useEffect(() => { setTabOverride(null); }, [pathname, currentTab]);

  // Keep the active section's submenu open when navigating.
  useEffect(() => {
    if (activeParentKey) setOpenKey(activeParentKey);
  }, [activeParentKey]);

  function setCollapsed(next, save = true) {
    setCollapsedState(next);
    setTip(null);
    if (save) {
      try { localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0'); } catch { /* ignore */ }
    }
  }

  // Phase 20 (owner): clicking the parent label navigates straight
  // to its default page (অর্ডারসমূহ → সব অর্ডার, প্রোডাক্ট → সব
  // প্রোডাক্ট, ল্যান্ডিং পেজসমূহ → সব পেজ, কুরিয়ার → কুরিয়ার ট্যাব).
  // Only the chevron toggles the submenu accordion.
  function onChevronClick(item) {
    if (collapsed) {
      setCollapsed(false);
      setOpenKey(item.key);
      return;
    }
    setOpenKey((prev) => (prev === item.key ? null : item.key));
  }

  function onNavigate() {
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      setCollapsed(true);
    }
  }

  function showTip(e, label) {
    if (!collapsed) return;
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ label, x: r.right + 12, y: r.top + r.height / 2 - 15 });
  }

  function renderBadge(item) {
    if (!(item.badge > 0)) return null;
    return (
      <span
        className={`sb-badge${item.badgeSolid ? ' solid' : ''}`}
        title={item.badgeTitle || ''}
      >
        {item.badge.toLocaleString('bn-BD')}
      </span>
    );
  }

  function renderItem(item) {
    const Icon = item.icon;
    const active = itemActive(item);
    if (!item.children) {
      const cls = `sb-link${active ? ' active' : ''}`;
      const inner = (
        <>
          <Icon size={20} className="ico" />
          <span className="txt">{item.label}</span>
          {renderBadge(item)}
        </>
      );
      if (item.addHref) {
        const open = openKey === item.key;
        return (
          <li className={`sb-item${open ? ' open' : ''}${active ? ' has-active' : ''}`} key={item.key}>
            <div className="sb-link has-sub"
              onMouseEnter={(e) => showTip(e, item.label)} onMouseLeave={() => setTip(null)}>
              <Link href={item.href} className="sb-parent" onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                onFocus={(e) => showTip(e, item.label)} onBlur={() => setTip(null)}>
                {inner}
              </Link>
              <button type="button" className="sb-chevron-btn" aria-expanded={open}
                aria-label={`${item.label} সাবমেনু ${open ? 'বন্ধ করুন' : 'খুলুন'}`}
                onClick={() => onChevronClick(item)}>
                <IconChevronRight size={16} className="sb-chevron" />
              </button>
            </div>
            <div className="sb-sub"><div className="sb-sub-inner">
              <ul className="sb-sub-list">
                <li>
                  <Link href={item.href} className={`sb-sub-link${pathname === item.href ? ' active' : ''}`}
                    aria-current={pathname === item.href ? 'page' : undefined} onClick={onNavigate}>
                    <span className="sb-sub-txt">{item.listLabel}</span>
                  </Link>
                </li>
                <li>
                  <Link href={item.addHref} className="sb-sub-link sb-sub-add" onClick={onNavigate}
                    title={item.addLabel} aria-label={item.addLabel}>
                    <span className="sb-add-btn" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                      </svg>
                    </span>
                  </Link>
                </li>
              </ul>
            </div></div>
          </li>
        );
      }
      return (
        <li className="sb-item" key={item.key}>
          {item.external ? (
            <a href={item.href} className={cls} onClick={onNavigate}
              onMouseEnter={(e) => showTip(e, item.label)} onMouseLeave={() => setTip(null)}
              onFocus={(e) => showTip(e, item.label)} onBlur={() => setTip(null)}>
              {inner}
            </a>
          ) : (
            <Link href={item.href} className={cls} onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              onMouseEnter={(e) => showTip(e, item.label)} onMouseLeave={() => setTip(null)}
              onFocus={(e) => showTip(e, item.label)} onBlur={() => setTip(null)}>
              {inner}
            </Link>
          )}
        </li>
      );
    }
    const open = openKey === item.key;
    return (
      <li
        key={item.key}
        className={`sb-item${open ? ' open' : ''}${active ? ' has-active' : ''}`}
      >
        <div
          className="sb-link has-sub"
          onMouseEnter={(e) => showTip(e, item.label)}
          onMouseLeave={() => setTip(null)}
        >
          <Link
            href={item.href}
            className="sb-parent"
            aria-current={active ? 'page' : undefined}
            onClick={onNavigate}
            onFocus={(e) => showTip(e, item.label)}
            onBlur={() => setTip(null)}
          >
            <Icon size={20} className="ico" />
            <span className="txt">{item.label}</span>
            {renderBadge(item)}
          </Link>
          <button
            type="button"
            className="sb-chevron-btn"
            aria-expanded={open}
            aria-label={`${item.label} সাবমেনু ${open ? 'বন্ধ করুন' : 'খুলুন'}`}
            onClick={() => onChevronClick(item)}
          >
            <IconChevronRight size={16} className="sb-chevron" />
          </button>
        </div>
        <div className="sb-sub">
          <div className="sb-sub-inner">
            <ul className="sb-sub-list">
              {item.children.map((child) => {
                const childIsActive = childActive(item, child);
                return (
                  <li key={child.href + child.label}>
                    <Link
                      href={child.href}
                      className={`sb-sub-link${childIsActive ? ' active' : ''}`}
                      aria-current={childIsActive ? 'page' : undefined}
                      onClick={onNavigate}
                    >
                      <span className="sb-sub-txt">{child.label}</span>
                      {typeof child.count === 'number' && (
                        <span className="sb-badge">{child.count.toLocaleString('bn-BD')}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </li>
    );
  }

  const waDigits = String(supportWhatsApp || '').replace(/\D/g, '');

  return (
    <div className={`dash-shell dash-theme-${theme}${collapsed ? ' sb-collapsed' : ''}${isEditor ? ' dash-editor-shell' : ''}`} data-dashboard-theme={theme}>
      <div
        className="sb-overlay"
        aria-hidden="true"
        onClick={() => setCollapsed(true)}
      />
      {tip && (
        <div className="sb-tip show" role="tooltip" style={{ left: tip.x, top: tip.y }}>
          {tip.label}
        </div>
      )}
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sb-brand">
          <span className="sb-logo">F</span>
          <span className="sb-brand-name">FunnelBD</span>
        </div>

        <button
          type="button"
          className="sb-collapse"
          aria-label={collapsed ? 'মেনু খুলুন' : 'মেনু কলাপ্স করুন'}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          <IconChevronRight size={14} />
        </button>

        <nav className="sb-scroll" ref={scrollRef} onScroll={() => setTip(null)}>
          {sections.map((section) => (
            <div key={section.label}>
              <div className="sb-section-label">{section.label}</div>
              <ul className="sb-list" data-accordion>
                {section.items.map(renderItem)}
              </ul>
            </div>
          ))}
        </nav>

        {/* Phase 37 (owner): compact footer — one small user row +
            one tiny wallet line; the old stacked block ate too
            much sidebar space. Support = icon links only. */}
        <div className="sb-footer">
          <div className="sb-user-row">
            <span className="sb-avatar" aria-hidden="true">
              {(shopName || 'আ').trim().charAt(0)}
            </span>
            <span className="sb-user-text">
              <span className="sb-shop-name">{shopName || 'আমার শপ'}</span>
              {email && <span className="sb-shop-email">{email}</span>}
            </span>
            <LogoutButton collapsed={collapsed} compact />
          </div>
          <div className="sb-wallet-line">
            <Link href="/dashboard/wallet" className="sb-wallet-link"
              title="ওয়ালেট ব্যালেন্স · মাসিক খরচ">
              <IconWallet size={13} className="ico" />
              <b>৳{Number(walletBalance || 0).toLocaleString('bn-BD')}</b>
              <span className="sb-wallet-sep">·</span>
              <span>মাসিক ৳{Number(monthlyPrice || 0).toLocaleString('bn-BD')}</span>
            </Link>
            {(supportPhone || supportWhatsApp) && (
              <span className="sb-support-icons">
                {supportPhone && (
                  <a href={`tel:${supportPhone}`} title={`সাপোর্ট: ${supportPhone}`}
                    aria-label={`সাপোর্টে কল করুন ${supportPhone}`}>
                    <IconPhone size={13} className="ico" />
                  </a>
                )}
                {supportWhatsApp && (
                  <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer"
                    title={`WhatsApp: ${supportWhatsApp}`}
                    aria-label={`WhatsApp সাপোর্ট ${supportWhatsApp}`}>
                    <IconChat size={13} className="ico" />
                  </a>
                )}
              </span>
            )}
          </div>
        </div>
      </aside>
      <main className={`dash-main${isEditor ? ' dash-main-editor' : ''}`}>{children}</main>
    </div>
  );
}
