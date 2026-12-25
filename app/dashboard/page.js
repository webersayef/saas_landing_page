import Link from 'next/link';
import { requireTenantUser } from '@/lib/auth-server';
import { listPagesByUser, listOrdersByUser } from '@/lib/store';
import { getSubscriptionStatus, STATUS_BN } from '@/lib/billing';
import { priceWithPricing } from '@/lib/plans';
import { getEffectivePricing } from '@/lib/settings';
import { planStateFor } from '@/lib/subscription';
import { statusLabel, normalizeStatus } from '@/lib/order-status';

export const dynamic = 'force-dynamic';

const bn = (n) => Number(n || 0).toLocaleString('bn-BD');
const taka = (n) => `৳${bn(n)}`;

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

// Demo-parity overview (PARITY-MAP §3.5 / step B1): 6 stat cards,
// last-7-days bars, orders-by-page panel, recent orders — all computed
// from this tenant's own orders. The SaaS subscription/wallet panel
// stays below as an extra settings-group.
export default async function OverviewPage() {
  const user = await requireTenantUser();
  const pages = await listPagesByUser(user.id);
  const orders = await listOrdersByUser(user.id);
  const pricing = await getEffectivePricing();
  const { plan, usage } = await planStateFor(user);
  const status = getSubscriptionStatus(user);

  const todayStart = startOfDay(new Date()).getTime();
  const isToday = (o) => {
    const t = new Date(o.createdAt).getTime();
    return Number.isFinite(t) && t >= todayStart;
  };
  const todayOrders = orders.filter(isToday);
  // Today's sales exclude cancelled orders — a cancelled order is not
  // revenue, so counting it would inflate the headline number.
  const todaySales = todayOrders
    .filter((o) => normalizeStatus(o.status) !== 'cancelled')
    .reduce((s, o) => s + (Number(o.total) || 0), 0);
  const pending = orders.filter((o) => normalizeStatus(o.status) === 'pending').length;
  const processing = orders.filter((o) => normalizeStatus(o.status) === 'processing').length;
  const cancelledToday = todayOrders.filter((o) => normalizeStatus(o.status) === 'cancelled').length;

  const stats = [
    [bn(todayOrders.length), 'আজকের অর্ডার'],
    [taka(todaySales), 'আজকের বিক্রি'],
    [bn(pending), 'পেন্ডিং অর্ডার'],
    [bn(processing), 'প্রসেসিং অর্ডার'],
    [bn(cancelledToday), 'আজ ক্যানসেলড'],
    [bn(orders.length), 'মোট অর্ডার'],
  ];

  // Last 7 days (oldest → today), bar height as % of the busiest day.
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = startOfDay(new Date());
    d.setDate(d.getDate() - (6 - i));
    const next = d.getTime() + 24 * 60 * 60 * 1000;
    const count = orders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return Number.isFinite(t) && t >= d.getTime() && t < next;
    }).length;
    return {
      key: d.toISOString(),
      label: d.toLocaleDateString('bn-BD', { weekday: 'short' }),
      date: d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }),
      count,
    };
  });
  const maxDay = Math.max(1, ...days.map((d) => d.count));

  // Orders by page. Orders carry pageId (not pageSlug), so resolve the
  // page title/slug from the tenant's page list; pageSlug is honoured
  // if a future order shape provides it.
  const pageById = new Map(pages.map((p) => [p.id, p]));
  const byPage = new Map();
  for (const o of orders) {
    const page = pageById.get(o.pageId);
    const slug = o.pageSlug || page?.slug || '';
    const key = slug || o.pageId || 'unknown';
    const row = byPage.get(key) || {
      key,
      title: page?.title || slug || 'অজানা পেজ',
      slug,
      count: 0,
    };
    row.count += 1;
    byPage.set(key, row);
  }
  const topPages = [...byPage.values()].sort((a, b) => b.count - a.count).slice(0, 8);

  const paidThrough = user.paidThrough ? new Date(user.paidThrough) : null;
  const paidThroughText = paidThrough && Number.isFinite(paidThrough.getTime())
    ? paidThrough.toLocaleDateString('bn-BD')
    : '—';

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">ওভারভিউ</h1>
        <Link className="cta-btn add-btn" href="/dashboard/orders">সব অর্ডার দেখুন</Link>
      </div>

      {plan.trial && (
        <section className="pkg-prompt">
          <div>
            <h2>আপনার প্যাকেজ বেছে নিন</h2>
            <p>এখন ফ্রি ট্রায়ালে আছেন। প্যাকেজ নিলে পেজ ও অর্ডারের লিমিট বাড়বে — পেমেন্ট করলেই অটো চালু হয়ে যাবে।</p>
          </div>
          <Link className="cta-btn" href="/dashboard/wallet#packages">প্যাকেজ দেখুন</Link>
        </section>
      )}

      <div className="stats-grid">
        {stats.map(([value, label]) => (
          <div className="stat-card" key={label}>
            <span className="stat-value">{value}</span>
            <span className="stat-label">{label}</span>
          </div>
        ))}
      </div>

      <div className="dash-columns">
        <section className="dash-panel">
          <h2 className="section-title">গত ৭ দিনের অর্ডার</h2>
          <div className="dash-bars">
            {days.map((d) => (
              <div className="dash-bar-col" key={d.key}>
                <span className="dash-bar-count">{bn(d.count)}</span>
                <div
                  className="dash-bar"
                  style={{ height: `${Math.max(4, Math.round((d.count / maxDay) * 100))}%` }}
                  title={`${d.date}: ${bn(d.count)}টি অর্ডার`}
                />
                <span className="dash-bar-label">{d.label}</span>
                <span className="dash-bar-label muted">{d.date}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="dash-panel">
          <h2 className="section-title">পেজ অনুযায়ী অর্ডার</h2>
          {topPages.length === 0 ? (
            <p className="admin-empty">এখনো কোনো অর্ডার আসেনি।</p>
          ) : (
            <div className="dash-page-list">
              {topPages.map((p) => (
                <div className="dash-page-row" key={p.key}>
                  <span>
                    <b>{p.title}</b>
                    {p.slug && <span className="cell-sub"> /s/{p.slug}</span>}
                  </span>
                  <span className="cell-total">{bn(p.count)}টি</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="page-head">
        <h2 className="section-title">সাম্প্রতিক অর্ডার</h2>
        <Link className="edit-btn" href="/dashboard/orders">সব দেখুন</Link>
      </div>
      {orders.length === 0 ? (
        <p className="admin-empty">এখনো কোনো অর্ডার আসেনি।</p>
      ) : (
        <div className="recent-list">
          {orders.slice(0, 8).map((o) => {
            const st = normalizeStatus(o.status);
            const chip = st === 'cancelled' ? 'chip chip-bad'
              : st === 'pending' || st === 'on_hold' ? 'chip chip-warn'
              : 'chip chip-ok';
            return (
              <Link className="recent-row" key={o.id} href={`/dashboard/orders/${o.id}`}>
                <span>
                  <b>{o.customerName || 'নাম নেই'}</b>
                  <span className="recent-meta"> · {o.phone || '—'}</span>
                  <span className="recent-meta">
                    {' · '}{new Date(o.createdAt).toLocaleString('bn-BD')}
                  </span>
                </span>
                <span className={chip}>{statusLabel(o.status)}</span>
                <span className="cell-total">{taka(o.total)}</span>
              </Link>
            );
          })}
        </div>
      )}

      <section className="settings-group">
        <h2>সাবস্ক্রিপশন ও ওয়ালেট</h2>
        <p className="settings-note">
          ল্যান্ডিং পেজ: <b>{bn(pages.length)}টি</b> · ওয়ালেট ব্যালেন্স:{' '}
          <b>{taka(user.walletBalance)}</b> · মাসিক খরচ:{' '}
          <b>{taka(plan?.price ?? priceWithPricing(pricing, pages.length))}</b>
        </p>
        <p className="settings-note">
          অবস্থা: <b>{STATUS_BN[status] || status}</b> · মেয়াদ: <b>{paidThroughText}</b>
        </p>
        {plan && (
          <p className="settings-note">
            প্যাকেজ: <b>{plan.name}</b> · এই মাসের অর্ডার:{' '}
            <b>{bn(usage.used)}{usage.limit ? ` / ${bn(usage.limit)}` : ' (আনলিমিটেড)'}</b>
            {usage.limit ? ` (${bn(usage.percent)}%)` : ''}
          </p>
        )}
        {usage.warning && (
          <p className="form-error">
            🔴 অর্ডার লিমিট প্রায় শেষ — লিমিটের পর আরো ৫০টি গ্রেস অর্ডার চলবে, তারপর নতুন অর্ডার বন্ধ হবে। পেজ বন্ধ হবে না, প্যাকেজ আপগ্রেড করুন।
          </p>
        )}
        {usage.over && (
          <p className="form-error">
            🔴 অর্ডার লিমিট পার — গ্রেসের ৫০টির মধ্যে চলছে। শেষ হলেই নতুন অর্ডার বন্ধ হবে, এখনই আপগ্রেড করুন।
          </p>
        )}
        <p>
          <Link className="edit-btn" href="/dashboard/wallet#packages">প্যাকেজ / আপগ্রেড</Link>
        </p>
      </section>
    </>
  );
}
