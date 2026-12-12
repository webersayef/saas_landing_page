'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ORDER_STATUSES, normalizeStatus, statusLabel } from '@/lib/order-status';
import { fraudWarnPhones, normalizeBdPhone, getProtectionSettings } from '@/lib/order-protection';
import { ordersToCsv, invoiceTotals } from '@/lib/order-export';
import { IconSearch, IconX, IconCheck } from '@/components/adminIcons';
import { SkeletonTable, BusyText } from '@/components/Skeleton';
import {
  enabledCourierProviders, defaultCourierProviderFrom, courierTrackingUrl,
} from '@/lib/integration-settings';

const PAGE_SIZE = 20;

export default function OrdersPage() {
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [pages, setPages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [blockedPhones, setBlockedPhones] = useState('');
  const [courierSet, setCourierSet] = useState(null);
  const [courierInfo, setCourierInfo] = useState(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('all');
  const [pageFilter, setPageFilter] = useState(() => searchParams?.get('page') || 'all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [providerSel, setProviderSel] = useState({});
  const [bulkStatus, setBulkStatus] = useState('processing');
  const [bulkProvider, setBulkProvider] = useState('');
  const [msg, setMsg] = useState(null); // { type: 'ok'|'err', text }
  const [busyId, setBusyId] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [quickId, setQuickId] = useState('');

  useEffect(() => {
    fetch('/api/me/orders', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .catch(() => setMsg({ type: 'err', text: 'অর্ডার লোড করা যায়নি, আবার চেষ্টা করুন।' }))
      .finally(() => setLoaded(true));
    fetch('/api/me/pages', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      setPages(d.pages || []);
    }).catch(() => {});
    fetch('/api/me/settings', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      if (d.user) {
        setBlockedPhones(getProtectionSettings(d.user).blockedPhones || '');
        setCourierSet(d.user.courierSet || {});
        setCourierInfo(d.user.courier || {});
      }
    }).catch(() => {});
  }, []);

  // Quick-view: close on Esc.
  useEffect(() => {
    if (!quickId) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setQuickId(''); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quickId]);

  // Phase 23: only enabled + set-up couriers appear as send options;
  // the seller's default courier is preselected.
  const courierOptions = courierInfo
    ? enabledCourierProviders(courierInfo, courierSet || {}) : [];
  const defaultProvider = courierInfo
    ? defaultCourierProviderFrom(courierInfo, courierSet || {}) : '';
  const effectiveProvider = (sel) => (
    courierOptions.some((p) => p.id === sel) ? sel : defaultProvider
  );

  function patchLocal(id, patch) {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }

  async function setStatus(id, status) {
    const prev = orders.find((o) => o.id === id);
    patchLocal(id, { status }); // immediate in-place update
    try {
      const res = await fetch('/api/me/orders', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ id, status }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || d.error) throw new Error(d.error || 'স্ট্যাটাস বদলানো যায়নি।');
      setMsg({ type: 'ok', text: `স্ট্যাটাস বদলে “${statusLabel(status)}” করা হয়েছে।` });
      return true;
    } catch (e) {
      if (prev) patchLocal(id, { status: prev.status });
      setMsg({ type: 'err', text: e.message || 'স্ট্যাটাস বদলানো যায়নি।' });
      return false;
    }
  }

  // Returns 'sent' | 'failed'; updates the row in place either way.
  async function sendCourier(o, provider) {
    try {
      const res = await fetch('/api/me/courier', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ id: o.id, provider }),
      });
      const d = await res.json().catch(() => ({}));
      if (d.result?.ok) {
        patchLocal(o.id, {
          courierStatus: 'sent', courierProvider: provider,
          courierConsignmentId: d.result.consignmentId, courierError: null,
        });
        return { ok: true, consignmentId: d.result.consignmentId };
      }
      const error = d.error || d.result?.error || 'কুরিয়ারে পাঠানো যায়নি।';
      patchLocal(o.id, { courierStatus: 'failed', courierProvider: provider, courierError: error });
      return { ok: false, error };
    } catch {
      const error = 'কুরিয়ারে পাঠানো যায়নি, আবার চেষ্টা করুন।';
      patchLocal(o.id, { courierStatus: 'failed', courierProvider: provider, courierError: error });
      return { ok: false, error };
    }
  }

  async function sendOne(o) {
    const provider = effectiveProvider(providerSel[o.id]);
    setBusyId(o.id);
    setMsg(null);
    const r = await sendCourier(o, provider);
    setBusyId('');
    setMsg(r.ok
      ? { type: 'ok', text: `কুরিয়ারে পাঠানো হয়েছে — কনসাইনমেন্ট: ${r.consignmentId}` }
      : { type: 'err', text: r.error });
  }

  async function bulkApplyStatus() {
    setBulkBusy(true);
    setMsg(null);
    let ok = 0; let failed = 0;
    for (const id of selected) {
      // eslint-disable-next-line no-await-in-loop
      if (await setStatus(id, bulkStatus)) ok += 1; else failed += 1;
    }
    setBulkBusy(false);
    setMsg(failed
      ? { type: 'err', text: `${ok}টি অর্ডারের স্ট্যাটাস বদলেছে, ${failed}টি বদলানো যায়নি।` }
      : { type: 'ok', text: `${ok}টি অর্ডারের স্ট্যাটাস “${statusLabel(bulkStatus)}” করা হয়েছে।` });
  }

  async function bulkSendCourier() {
    const provider = effectiveProvider(bulkProvider);
    const targets = orders.filter((o) => selected.includes(o.id));
    let sent = 0; let skipped = 0; let failed = 0;
    setBulkBusy(true);
    setMsg(null);
    for (const o of targets) {
      if (o.courierStatus === 'sent') { skipped += 1; continue; }
      // eslint-disable-next-line no-await-in-loop
      const r = await sendCourier(o, provider);
      if (r.ok) sent += 1; else failed += 1;
    }
    setBulkBusy(false);
    setMsg({
      type: failed ? 'err' : 'ok',
      text: `কুরিয়ার: ${sent}টি পাঠানো হয়েছে, ${skipped}টি আগেই পাঠানো ছিল (বাদ), ${failed}টি ব্যর্থ।`,
    });
  }

  const warnPhones = useMemo(() => fraudWarnPhones(orders, blockedPhones), [orders, blockedPhones]);
  const counts = useMemo(() => {
    const c = { all: orders.length };
    for (const s of ORDER_STATUSES) c[s.value] = 0;
    for (const o of orders) c[normalizeStatus(o.status)] += 1;
    return c;
  }, [orders]);
  // Orders carry pageId (not pageSlug) — resolve slug/title from
  // the tenant's page list for the filter + page tag.
  const pageById = useMemo(() => new Map(pages.map((p) => [p.id, p])), [pages]);
  const slugForOrder = (o) => o.pageSlug || pageById.get(o.pageId)?.slug || '';
  const pageOptions = useMemo(() => {
    const bySlug = new Map();
    for (const p of pages) bySlug.set(p.slug, p.title ? `${p.title} (${p.slug})` : p.slug);
    for (const o of orders) if (o.pageSlug && !bySlug.has(o.pageSlug)) bySlug.set(o.pageSlug, o.pageSlug);
    return [...bySlug.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [pages, orders]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab !== 'all' && normalizeStatus(o.status) !== tab) return false;
      if (pageFilter !== 'all' && slugForOrder(o) !== pageFilter) return false;
      if (fromDate || toDate) {
        const t = o.createdAt ? new Date(o.createdAt).getTime() : NaN;
        if (Number.isNaN(t)) return false;
        if (fromDate && t < new Date(`${fromDate}T00:00:00`).getTime()) return false;
        if (toDate && t > new Date(`${toDate}T23:59:59`).getTime()) return false;
      }
      if (!q) return true;
      return (o.phone || '').includes(q)
        || (o.customerName || '').toLowerCase().includes(q)
        || (o.id || '').toLowerCase().includes(q);
    });
  }, [orders, pages, search, tab, pageFilter, fromDate, toDate]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const allPageSelected = pageRows.length > 0 && pageRows.every((o) => selected.includes(o.id));
  const quickOrder = orders.find((o) => o.id === quickId) || null;

  function resetPage(fn) {
    return (e) => { fn(e.target.value); setPage(1); };
  }
  function toggleOne(id, checked) {
    setSelected((prev) => (checked ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)));
  }
  function togglePage(checked) {
    const ids = pageRows.map((o) => o.id);
    setSelected((prev) => (checked
      ? [...new Set([...prev, ...ids])]
      : prev.filter((x) => !ids.includes(x))));
  }

  function exportCsv() {
    const csv = ordersToCsv(filtered);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orders.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">অর্ডারসমূহ ({counts.all})</h1>
        <button className="cta-btn add-btn" type="button" onClick={exportCsv} disabled={!filtered.length}>
          CSV এক্সপোর্ট ({filtered.length})
        </button>
      </div>

      <div className="status-tabs">
        <button type="button" className={tab === 'all' ? 'on' : ''}
          onClick={() => { setTab('all'); setPage(1); }}>সব ({counts.all})</button>
        {ORDER_STATUSES.map((s) => (
          <button key={s.value} type="button" className={tab === s.value ? 'on' : ''}
            onClick={() => { setTab(s.value); setPage(1); }}>
            {s.label} ({counts[s.value] || 0})
          </button>
        ))}
      </div>

      <div className="orders-filters">
        <label>
          <IconSearch size={16} />{' '}
          <input value={search} onChange={resetPage(setSearch)}
            placeholder="ফোন নম্বর, নাম বা অর্ডার আইডি দিয়ে খুঁজুন…" />
        </label>
        <select value={pageFilter} onChange={resetPage(setPageFilter)} aria-label="পেজ">
          <option value="all">সব পেজ</option>
          {pageOptions.map(([slug, label]) => <option key={slug} value={slug}>{label}</option>)}
        </select>
        <label>থেকে <input type="date" value={fromDate} onChange={resetPage(setFromDate)} /></label>
        <label>পর্যন্ত <input type="date" value={toDate} onChange={resetPage(setToDate)} /></label>
        {(search || pageFilter !== 'all' || fromDate || toDate) && (
          <button type="button" className="dash-btn alt" onClick={() => {
            setSearch(''); setPageFilter('all'); setFromDate(''); setToDate(''); setPage(1);
          }}>ফিল্টার মুছুন</button>
        )}
      </div>

      {msg && <p className={msg.type === 'ok' ? 'save-ok' : 'form-error'}>{msg.text}</p>}

      {selected.length > 0 && (
        <div className="bulk-bar">
          <b>{selected.length}টি সিলেক্ট করা</b>
          <select className={`status-select st-${bulkStatus}`} value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value)} aria-label="বাল্ক স্ট্যাটাস">
            {ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <button type="button" className="edit-btn" disabled={bulkBusy} onClick={bulkApplyStatus}>
            <IconCheck size={15} /> স্ট্যাটাস প্রয়োগ
          </button>
          {courierOptions.length > 0 ? (
            <>
              <select value={effectiveProvider(bulkProvider)}
                onChange={(e) => setBulkProvider(e.target.value)} aria-label="বাল্ক কুরিয়ার">
                {courierOptions.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
              <button type="button" className="edit-btn" disabled={bulkBusy} onClick={bulkSendCourier}>
                {bulkBusy ? <BusyText>পাঠানো হচ্ছে…</BusyText> : 'কুরিয়ারে পাঠান'}
              </button>
            </>
          ) : (
            <Link className="edit-btn" href="/dashboard/courier">
              কুরিয়ার চালু করুন
            </Link>
          )}
          <button type="button" className="danger-btn" disabled={bulkBusy}
            onClick={() => setSelected([])}>সিলেকশন মুছুন</button>
        </div>
      )}

      {!loaded && <SkeletonTable />}
      {loaded && orders.length === 0 && <p className="admin-empty">এখনো কোনো অর্ডার আসেনি।</p>}
      {loaded && orders.length > 0 && filtered.length === 0 && (
        <p className="admin-empty">এই ফিল্টারে কোনো অর্ডার নেই।</p>
      )}

      {filtered.length > 0 && (
        <>
          {/* Phase 20 (owner): WooCommerce-style essential columns
              only — NO horizontal scroll. Address, page, verify and
              courier live in quick-view / order detail. */}
          <div className="table-wrap orders-wrap">
            <table className="orders-table zebra-table">
              <thead>
                <tr>
                  <th className="col-check">
                    <input type="checkbox" checked={allPageSelected}
                      onChange={(e) => togglePage(e.target.checked)} aria-label="এই পেজের সব সিলেক্ট" />
                  </th>
                  <th>অর্ডার</th><th>কাস্টমার</th><th>প্রোডাক্ট</th>
                  <th className="col-total">মোট</th><th>স্ট্যাটাস</th><th className="col-action">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((o) => {
                  const suspect = warnPhones.has(normalizeBdPhone(o.phone || ''));
                  const isSelected = selected.includes(o.id);
                  const items = Array.isArray(o.items) ? o.items : [];
                  const first = items[0];
                  const restCount = items.length - 1;
                  return (
                    <tr key={o.id} className={isSelected ? 'row-selected' : ''}>
                      <td className="col-check" data-label="সিলেক্ট">
                        <input type="checkbox" checked={isSelected}
                          onChange={(e) => toggleOne(o.id, e.target.checked)}
                          aria-label={`অর্ডার ${String(o.id).slice(0, 8)} সিলেক্ট`} />
                      </td>
                      <td data-label="অর্ডার">
                        <Link className="ord-id-link" href={`/dashboard/orders/${o.id}`}>
                          #{String(o.id).slice(0, 8).toUpperCase()}
                        </Link>
                        <div className="cell-sub">
                          {o.createdAt
                            ? new Date(o.createdAt).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' })
                            : ''}
                        </div>
                        {o.courierStatus === 'sent' && (
                          <span className="courier-chip ok" title={o.courierConsignmentId || ''}>
                            কুরিয়ারে পাঠানো হয়েছে
                          </span>
                        )}
                        {o.courierStatus === 'failed' && (
                          <span className="courier-chip err" title={o.courierError || ''}>
                            কুরিয়ার ব্যর্থ
                          </span>
                        )}
                      </td>
                      <td data-label="কাস্টমার">
                        <Link className="ord-name-link" href={`/dashboard/orders/${o.id}`}>
                          {o.customerName || 'নাম নেই'}
                        </Link>
                        {suspect && (
                          <span className="fraud-chip"
                            title="একই নম্বর থেকে বারবার অর্ডার বা ব্লক-লিস্টের নম্বর — কল করে যাচাই করুন">
                            Verify
                          </span>
                        )}
                        <div className="cell-sub"><a href={`tel:${o.phone}`}>{o.phone}</a></div>
                      </td>
                      <td className="cell-products" data-label="প্রোডাক্ট">
                        {first ? (
                          <>
                            <div>
                              {first.name} <span className="cell-qty">× {first.quantity}</span>
                              {first.variant && <span className="cell-variant"> ({first.variant})</span>}
                            </div>
                            {restCount > 0 && (
                              <div className="cell-sub">+ আরো {restCount}টি প্রোডাক্ট</div>
                            )}
                          </>
                        ) : `× ${o.quantity}`}
                      </td>
                      <td className="cell-total" data-label="মোট">৳{o.total}</td>
                      <td data-label="স্ট্যাটাস">
                        <select className={`status-select st-${normalizeStatus(o.status)}`}
                          value={normalizeStatus(o.status)}
                          onChange={(e) => setStatus(o.id, e.target.value)} aria-label="স্ট্যাটাস">
                          {ORDER_STATUSES.map((st) => (
                            <option key={st.value} value={st.value}>{st.label}</option>
                          ))}
                        </select>
                      </td>
                      <td className="col-action" data-label="অ্যাকশন">
                        <span className="ord-actions">
                          <button type="button" className="edit-btn" onClick={() => setQuickId(o.id)}>
                            কুইক ভিউ
                          </button>
                          <Link className="ord-action-link" href={`/dashboard/orders/${o.id}`}>বিস্তারিত</Link>
                          <Link className="ord-action-link" href={`/dashboard/orders/${o.id}/invoice`}
                            target="_blank">ইনভয়েস</Link>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pageCount > 1 && (
            <div className="orders-pager">
              <button type="button" className="dash-btn alt" disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}>আগের</button>
              <span>পেজ {currentPage} / {pageCount} (মোট {filtered.length}টি অর্ডার)</span>
              <button type="button" className="dash-btn alt" disabled={currentPage >= pageCount}
                onClick={() => setPage(currentPage + 1)}>পরের</button>
            </div>
          )}
        </>
      )}

      {quickOrder && (
        <div className="qv-backdrop" onClick={() => setQuickId('')}>
          <div className="qv-modal" role="dialog" aria-modal="true"
            aria-label="অর্ডার কুইক ভিউ" onClick={(e) => e.stopPropagation()}>
            <div className="qv-head">
              <h2>অর্ডার #{String(quickOrder.id).slice(0, 8).toUpperCase()}</h2>
              <button type="button" className="edit-btn" onClick={() => setQuickId('')}
                aria-label="বন্ধ করুন"><IconX size={16} /></button>
            </div>
            <div className="qv-grid">
              <div><b>কাস্টমার</b><div>{quickOrder.customerName}</div></div>
              <div>
                <b>ফোন</b>
                <div><a href={`tel:${quickOrder.phone}`}>{quickOrder.phone}</a></div>
              </div>
              <div><b>ঠিকানা</b><div>{quickOrder.address}</div></div>
              <div>
                <b>তারিখ</b>
                <div>{quickOrder.createdAt ? new Date(quickOrder.createdAt).toLocaleString('bn-BD') : '—'}</div>
              </div>
              <div>
                <b>পেজ</b>
                <div>{slugForOrder(quickOrder)
                  ? <span className="page-tag">{slugForOrder(quickOrder)}</span> : '—'}</div>
              </div>
              <div>
                <b>স্ট্যাটাস</b>
                <div>
                  <select className={`status-select st-${normalizeStatus(quickOrder.status)}`}
                    value={normalizeStatus(quickOrder.status)}
                    onChange={(e) => setStatus(quickOrder.id, e.target.value)} aria-label="স্ট্যাটাস">
                    {ORDER_STATUSES.map((st) => (
                      <option key={st.value} value={st.value}>{st.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              {warnPhones.has(normalizeBdPhone(quickOrder.phone || '')) && (
                <div>
                  <b>যাচাই</b>
                  <div>
                    <span className="fraud-chip">Verify</span>{' '}
                    একই নম্বর থেকে বারবার অর্ডার বা ব্লক-লিস্টের নম্বর — কল করে যাচাই করুন।
                  </div>
                </div>
              )}
              <div>
                <b>কুরিয়ার</b>
                <div>
                  {quickOrder.courierStatus === 'sent'
                    ? (
                      <span className="qv-courier">
                        <span className="courier-chip ok">
                          {quickOrder.courierProvider}: {quickOrder.courierConsignmentId}
                        </span>
                        {courierTrackingUrl(quickOrder.courierProvider, quickOrder.courierConsignmentId, quickOrder.phone) && (
                          <a className="edit-btn" target="_blank" rel="noreferrer"
                            href={courierTrackingUrl(quickOrder.courierProvider, quickOrder.courierConsignmentId, quickOrder.phone)}>
                            ট্র্যাক করুন
                          </a>
                        )}
                      </span>
                    )
                    : (
                      <span className="qv-courier">
                        {quickOrder.courierStatus === 'failed' && (
                          <span className="courier-chip err" title={quickOrder.courierError || ''}>
                            ব্যর্থ হয়েছে{quickOrder.courierError ? `: ${quickOrder.courierError}` : ''}
                          </span>
                        )}
                        {courierOptions.length > 0 ? (
                          <>
                            <select value={effectiveProvider(providerSel[quickOrder.id])}
                              onChange={(e) => setProviderSel({ ...providerSel, [quickOrder.id]: e.target.value })}
                              aria-label="কুরিয়ার প্রোভাইডার">
                              {courierOptions.map((p) => (
                                <option key={p.id} value={p.id}>{p.label}</option>
                              ))}
                            </select>
                            <button type="button" className="edit-btn" disabled={busyId === quickOrder.id}
                              onClick={() => sendOne(quickOrder)}>
                              {busyId === quickOrder.id ? <BusyText>পাঠানো হচ্ছে…</BusyText> : 'কুরিয়ারে পাঠান'}
                            </button>
                          </>
                        ) : (
                          <Link className="edit-btn" href="/dashboard/courier">
                            আগে কুরিয়ার চালু করুন
                          </Link>
                        )}
                      </span>
                    )}
                </div>
              </div>
            </div>
            <table className="invoice-table">
              <thead>
                <tr><th>প্রোডাক্ট</th><th>দাম</th><th>পরিমাণ</th><th>মোট</th></tr>
              </thead>
              <tbody>
                {invoiceTotals(quickOrder).lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.name}{l.variant && <div className="cell-variant">{l.variant}</div>}</td>
                    <td>৳{l.price}</td><td>{l.quantity}</td><td>৳{l.price * l.quantity}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={3}>সাবটোটাল</td><td>৳{invoiceTotals(quickOrder).subtotal}</td></tr>
                <tr><td colSpan={3}>ডেলিভারি চার্জ</td><td>৳{invoiceTotals(quickOrder).deliveryCharge}</td></tr>
                <tr><td colSpan={3}><b>সর্বমোট</b></td><td><b>৳{invoiceTotals(quickOrder).total}</b></td></tr>
              </tfoot>
            </table>
            <div className="qv-actions">
              {normalizeStatus(quickOrder.status) !== 'completed' && (
                <button type="button" className="cta-btn add-btn"
                  onClick={() => setStatus(quickOrder.id, 'completed')}>
                  <IconCheck size={15} /> সম্পন্ন করুন
                </button>
              )}
              <Link className="dash-btn alt" href={`/dashboard/orders/${quickOrder.id}`}>বিস্তারিত</Link>
              <Link className="dash-btn alt" href={`/dashboard/orders/${quickOrder.id}/invoice`}
                target="_blank">ইনভয়েস</Link>
              <button type="button" className="danger-btn" onClick={() => setQuickId('')}>বন্ধ করুন</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
