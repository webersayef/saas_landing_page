'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ORDER_STATUSES, normalizeStatus, statusLabel } from '@/lib/order-status';
import { invoiceTotals } from '@/lib/order-export';
import { IconPrinter } from '@/components/adminIcons';
import { SkeletonPage, BusyText } from '@/components/Skeleton';
import {
  enabledCourierProviders, defaultCourierProviderFrom, courierTrackingUrl,
} from '@/lib/integration-settings';

// Order detail (Phase 14 parity with the demo's /admin/orders/[id]):
// customer / order / courier groups + the printable invoice sheet
// embedded below. Data comes only from the existing tenant APIs
// (GET/PATCH /api/me/orders, GET /api/me/settings, POST
// /api/me/courier) — no new fields. The demo's internal-note box is
// omitted: SaaS orders have no note field/API.
export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [shopName, setShopName] = useState('আমার শপ');
  const [pageSlug, setPageSlug] = useState('');
  const [courierSet, setCourierSet] = useState(null);
  const [courierInfo, setCourierInfo] = useState(null);
  const [provider, setProvider] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [msg, setMsg] = useState(null); // { type: 'ok'|'err', text }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/me/orders', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/me/settings', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/me/pages', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({})),
    ]).then(([od, sd, pd]) => {
      const found = (od.orders || []).find((o) => o.id === id);
      if (!found) { setNotFound(true); return; }
      setOrder(found);
      // Orders carry pageId; resolve the slug for the page tag.
      setPageSlug(found.pageSlug || (pd.pages || []).find((x) => x.id === found.pageId)?.slug || '');
      if (sd.user) {
        setShopName(sd.user.shopName || 'আমার শপ');
        setCourierSet(sd.user.courierSet || {});
        setCourierInfo(sd.user.courier || {});
      }
    }).catch(() => setNotFound(true));
  }, [id]);

  const courierOptions = courierInfo
    ? enabledCourierProviders(courierInfo, courierSet || {}) : [];
  const defaultProvider = courierInfo
    ? defaultCourierProviderFrom(courierInfo, courierSet || {}) : '';
  const effectiveProvider = courierOptions.some((p) => p.id === provider)
    ? provider : defaultProvider;

  async function setStatus(status) {
    const prev = order;
    setOrder({ ...order, status }); // immediate in-place update
    try {
      const res = await fetch('/api/me/orders', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ id: order.id, status }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || d.error) throw new Error(d.error || 'স্ট্যাটাস বদলানো যায়নি।');
      setMsg({ type: 'ok', text: `স্ট্যাটাস বদলে “${statusLabel(status)}” করা হয়েছে।` });
    } catch (e) {
      setOrder(prev);
      setMsg({ type: 'err', text: e.message || 'স্ট্যাটাস বদলানো যায়নি।' });
    }
  }

  async function sendCourier() {
    const p = effectiveProvider;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/me/courier', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ id: order.id, provider: p }),
      });
      const d = await res.json().catch(() => ({}));
      if (d.result?.ok) {
        setOrder({
          ...order, courierStatus: 'sent', courierProvider: p,
          courierConsignmentId: d.result.consignmentId, courierError: null,
        });
        setMsg({ type: 'ok', text: `কুরিয়ারে পাঠানো হয়েছে — কনসাইনমেন্ট: ${d.result.consignmentId}` });
      } else {
        const error = d.error || d.result?.error || 'কুরিয়ারে পাঠানো যায়নি।';
        setOrder({ ...order, courierStatus: 'failed', courierProvider: p, courierError: error });
        setMsg({ type: 'err', text: error });
      }
    } catch {
      const error = 'কুরিয়ারে পাঠানো যায়নি, আবার চেষ্টা করুন।';
      setOrder({ ...order, courierStatus: 'failed', courierProvider: p, courierError: error });
      setMsg({ type: 'err', text: error });
    }
    setBusy(false);
  }

  if (notFound) {
    return (
      <>
        <div className="page-head">
          <h1 className="page-title">অর্ডার বিস্তারিত</h1>
          <Link className="dash-btn alt" href="/dashboard/orders">অর্ডার তালিকায় ফিরুন</Link>
        </div>
        <p className="admin-empty">অর্ডার পাওয়া যায়নি।</p>
      </>
    );
  }
  if (!order) return <SkeletonPage />;

  const o = order;
  const t = invoiceTotals(o);
  const shortId = String(o.id).slice(0, 8).toUpperCase();

  return (
    <>
      <div className="page-head no-print">
        <h1 className="page-title">অর্ডার #{shortId}</h1>
        <span>
          <Link className="dash-btn alt" href="/dashboard/orders">অর্ডার তালিকা</Link>{' '}
          <Link className="dash-btn alt" href={`/dashboard/orders/${o.id}/invoice`}
            target="_blank">ইনভয়েস</Link>{' '}
          <button className="cta-btn add-btn" type="button" onClick={() => window.print()}>
            <IconPrinter size={16} /> প্রিন্ট করুন
          </button>
        </span>
      </div>

      {msg && <p className={`${msg.type === 'ok' ? 'save-ok' : 'form-error'} no-print`}>{msg.text}</p>}

      <div className="detail-grid no-print">
        <section className="settings-group">
          <h2>কাস্টমার</h2>
          <dl className="detail-dl">
            <div><dt>নাম</dt><dd>{o.customerName}</dd></div>
            <div><dt>ফোন</dt><dd><a href={`tel:${o.phone}`}>{o.phone}</a></dd></div>
            <div><dt>ঠিকানা</dt><dd>{o.address}</dd></div>
            {(Array.isArray(o.customFields) ? o.customFields : []).map((f, i) => (
              <div key={i}><dt>{f.label}</dt><dd>{f.value}</dd></div>
            ))}
          </dl>
        </section>

        <section className="settings-group">
          <h2>অর্ডার</h2>
          <dl className="detail-dl">
            <div><dt>অর্ডার আইডি</dt><dd>#{shortId}</dd></div>
            <div>
              <dt>তারিখ</dt>
              <dd>{o.createdAt ? new Date(o.createdAt).toLocaleString('bn-BD') : '—'}</dd>
            </div>
            <div>
              <dt>পেজ</dt>
              <dd>{pageSlug ? <span className="page-tag">{pageSlug}</span> : '—'}</dd>
            </div>
            <div><dt>সর্বমোট</dt><dd className="cell-total">৳{t.total}</dd></div>
            <div>
              <dt>স্ট্যাটাস</dt>
              <dd>
                <select className={`status-select st-${normalizeStatus(o.status)}`}
                  value={normalizeStatus(o.status)}
                  onChange={(e) => setStatus(e.target.value)} aria-label="স্ট্যাটাস">
                  {ORDER_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </dd>
            </div>
          </dl>
        </section>

        <section className="settings-group">
          <h2>কুরিয়ার</h2>
          {o.courierStatus === 'sent' ? (
            <dl className="detail-dl">
              <div>
                <dt>অবস্থা</dt>
                <dd>
                  <span className="courier-chip ok">
                    {o.courierProvider}: {o.courierConsignmentId}
                  </span>
                </dd>
              </div>
              <div><dt>প্রোভাইডার</dt><dd>{o.courierProvider}</dd></div>
              <div><dt>কনসাইনমেন্ট আইডি</dt><dd>{o.courierConsignmentId}</dd></div>
              {courierTrackingUrl(o.courierProvider, o.courierConsignmentId, o.phone) && (
                <div>
                  <dt>ট্র্যাকিং</dt>
                  <dd>
                    <a className="edit-btn" target="_blank" rel="noreferrer"
                      href={courierTrackingUrl(o.courierProvider, o.courierConsignmentId, o.phone)}>
                      ট্র্যাক করুন
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <>
              {o.courierStatus === 'failed' && (
                <p>
                  <span className="courier-chip err" title={o.courierError || ''}>ব্যর্থ হয়েছে</span>
                  {o.courierError && <span className="cell-sub"> {o.courierError}</span>}
                </p>
              )}
              {courierOptions.length > 0 ? (
                <>
                  <div className="field">
                    <label htmlFor="detail-courier-provider">কুরিয়ার প্রোভাইডার</label>
                    <select id="detail-courier-provider" value={effectiveProvider}
                      onChange={(e) => setProvider(e.target.value)}>
                      {courierOptions.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                  <button type="button" className="cta-btn add-btn" disabled={busy} onClick={sendCourier}>
                    {busy ? <BusyText>পাঠানো হচ্ছে…</BusyText> : 'কুরিয়ারে পাঠান'}
                  </button>
                </>
              ) : (
                <p className="settings-note">
                  কোনো কুরিয়ার চালু করা নেই।{' '}
                  <Link href="/dashboard/courier">কুরিয়ার ইন্টিগ্রেশনে</Link>{' '}
                  গিয়ে একটি কুরিয়ার চালু করে সেভ করুন।
                </p>
              )}
            </>
          )}
        </section>
      </div>

      <section className="settings-group no-print">
        <h2>আইটেম</h2>
        <div className="table-wrap">
          <table className="invoice-table">
            <thead>
              <tr><th>প্রোডাক্ট</th><th>দাম</th><th>পরিমাণ</th><th>মোট</th></tr>
            </thead>
            <tbody>
              {t.lines.map((l, i) => (
                <tr key={i}>
                  <td>{l.name}{l.variant && <div className="cell-variant">{l.variant}</div>}</td>
                  <td>৳{l.price}</td><td>{l.quantity}</td><td>৳{l.price * l.quantity}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={3}>সাবটোটাল</td><td>৳{t.subtotal}</td></tr>
              <tr><td colSpan={3}>ডেলিভারি চার্জ</td><td>৳{t.deliveryCharge}</td></tr>
              <tr className="invoice-total-row">
                <td colSpan={3}><b>সর্বমোট</b></td><td><b>৳{t.total}</b></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Printable invoice sheet (same markup as the invoice route). */}
      <div className="invoice-sheet">
        <div className="invoice-head">
          <h2>{shopName}</h2>
          <div>
            <div><b>ইনভয়েস</b></div>
            <div>নম্বর: {shortId}</div>
            <div>তারিখ: {o.createdAt ? new Date(o.createdAt).toLocaleString('bn-BD') : ''}</div>
            <div>স্ট্যাটাস: {statusLabel(o.status)}</div>
          </div>
        </div>
        <div className="invoice-customer">
          <div><b>কাস্টমার:</b> {o.customerName}</div>
          <div><b>ফোন:</b> {o.phone}</div>
          <div><b>ঠিকানা:</b> {o.address}</div>
          {o.courierConsignmentId && (
            <div><b>কুরিয়ার:</b> {o.courierProvider} — {o.courierConsignmentId}</div>
          )}
        </div>
        <table className="invoice-table">
          <thead>
            <tr><th>প্রোডাক্ট</th><th>দাম</th><th>পরিমাণ</th><th>মোট</th></tr>
          </thead>
          <tbody>
            {t.lines.map((l, i) => (
              <tr key={i}>
                <td>{l.name}{l.variant && <div className="cell-variant">{l.variant}</div>}</td>
                <td>৳{l.price}</td><td>{l.quantity}</td><td>৳{l.price * l.quantity}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={3}>সাবটোটাল</td><td>৳{t.subtotal}</td></tr>
            <tr><td colSpan={3}>ডেলিভারি চার্জ</td><td>৳{t.deliveryCharge}</td></tr>
            <tr className="invoice-total-row">
              <td colSpan={3}><b>সর্বমোট</b></td><td><b>৳{t.total}</b></td>
            </tr>
          </tfoot>
        </table>
        <p className="invoice-thanks">ধন্যবাদ! {shopName}-এর সাথে থাকার জন্য।</p>
      </div>
    </>
  );
}
