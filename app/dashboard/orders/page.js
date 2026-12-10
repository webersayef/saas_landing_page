'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ORDER_STATUSES, normalizeStatus } from '@/lib/order-status';
import { fraudWarnPhones, normalizeBdPhone, getProtectionSettings } from '@/lib/order-protection';
import { ordersToCsv } from '@/lib/order-export';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [blockedPhones, setBlockedPhones] = useState('');
  const [courierSet, setCourierSet] = useState(null);
  const [courierInfo, setCourierInfo] = useState(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('all');
  const [providerSel, setProviderSel] = useState({});
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState('');

  async function load() {
    const res = await fetch('/api/me/orders', { cache: 'no-store' });
    const d = await res.json();
    setOrders(d.orders || []);
  }
  useEffect(() => {
    load();
    fetch('/api/me/settings', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      if (d.user) {
        setBlockedPhones(getProtectionSettings(d.user).blockedPhones || '');
        setCourierSet(d.user.courierSet || {});
        setCourierInfo(d.user.courier || {});
      }
    }).catch(() => {});
  }, []);

  async function setStatus(id, status) {
    await fetch('/api/me/orders', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    load();
  }

  // Preselect the provider the tenant actually configured (from the
  // masked settings response: courierSet flags + visible store id).
  const steadfastReady = !!(courierSet?.steadfastApiKey && courierSet?.steadfastSecret);
  const pathaoReady = !!(courierSet?.pathaoClientId && courierSet?.pathaoSecret && courierInfo?.pathaoStoreId);

  async function sendCourier(o) {
    const provider = providerSel[o.id]
      || (steadfastReady ? 'steadfast' : pathaoReady ? 'pathao' : 'steadfast');
    setBusyId(o.id);
    setMsg('');
    try {
      const res = await fetch('/api/me/courier', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: o.id, provider }),
      });
      const d = await res.json().catch(() => ({}));
      if (d.result?.ok) setMsg(`✅ কুরিয়ারে পাঠানো হয়েছে — কনসাইনমেন্ট: ${d.result.consignmentId}`);
      else setMsg(`⚠️ ${d.error || d.result?.error || 'কুরিয়ারে পাঠানো যায়নি।'}`);
    } catch {
      setMsg('⚠️ কুরিয়ারে পাঠানো যায়নি, আবার চেষ্টা করুন।');
    }
    setBusyId('');
    load();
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

  const warnPhones = useMemo(() => fraudWarnPhones(orders, blockedPhones), [orders, blockedPhones]);
  const counts = useMemo(() => {
    const c = { all: orders.length };
    for (const s of ORDER_STATUSES) c[s.value] = 0;
    for (const o of orders) c[normalizeStatus(o.status)] += 1;
    return c;
  }, [orders]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab !== 'all' && normalizeStatus(o.status) !== tab) return false;
      if (!q) return true;
      return (o.phone || '').includes(q)
        || (o.customerName || '').toLowerCase().includes(q)
        || (o.id || '').toLowerCase().includes(q);
    });
  }, [orders, search, tab]);

  return (
    <>
      <h1>অর্ডার</h1>
      <div className="card">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="ফোন নম্বর বা নাম দিয়ে খুঁজুন…"
            style={{ flex: '1 1 220px' }}
          />
          <button className="btn" type="button" onClick={exportCsv} disabled={!filtered.length}>
            CSV এক্সপোর্ট ({filtered.length})
          </button>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
          <button type="button" className={tab === 'all' ? 'btn' : 'btn secondary'}
            onClick={() => setTab('all')}>সব ({counts.all})</button>
          {ORDER_STATUSES.map((s) => (
            <button key={s.value} type="button"
              className={tab === s.value ? 'btn' : 'btn secondary'}
              onClick={() => setTab(s.value)}>{s.label} ({counts[s.value] || 0})</button>
          ))}
        </div>
        {msg && <p style={{ fontWeight: 600 }}>{msg}</p>}
      </div>
      <div className="card">
        {orders.length === 0 && <p className="muted">এখনো কোনো অর্ডার আসেনি।</p>}
        {orders.length > 0 && filtered.length === 0 && <p className="muted">এই ফিল্টারে কোনো অর্ডার নেই।</p>}
        {filtered.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>কাস্টমার</th><th>ফোন</th><th>ঠিকানা</th><th>আইটেম</th>
                <th>মোট</th><th>কুরিয়ার</th><th>স্ট্যাটাস</th><th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => {
                const suspect = warnPhones.has(normalizeBdPhone(o.phone || ''));
                return (
                  <tr key={o.id}>
                    <td>
                      {o.customerName}
                      <div className="muted" style={{ fontSize: 12 }}>
                        {o.createdAt ? new Date(o.createdAt).toLocaleString('bn-BD') : ''}
                      </div>
                    </td>
                    <td>
                      <a href={`tel:${o.phone}`}>{o.phone}</a>
                      {suspect && (
                        <span className="chip chip-warn" title="একই নম্বর থেকে বারবার অর্ডার বা ব্লক-লিস্টের নম্বর — কল করে যাচাই করুন">
                          ⚠️ Verify
                        </span>
                      )}
                    </td>
                    <td>{o.address}</td>
                    <td>
                      {Array.isArray(o.items) && o.items.length
                        ? o.items.map((it, i) => (
                          <div key={i}>
                            {it.name} × {it.quantity}
                            {it.variant && <div className="muted">{it.variant}</div>}
                          </div>
                        ))
                        : `× ${o.quantity}`}
                    </td>
                    <td>৳{o.total}</td>
                    <td>
                      {o.courierStatus === 'sent' ? (
                        <span className="chip chip-ok" title={o.courierConsignmentId || ''}>
                          🚚 {o.courierProvider}: {o.courierConsignmentId}
                        </span>
                      ) : (
                        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          {o.courierStatus === 'failed' && (
                            <span className="chip chip-bad" title={o.courierError || ''}>ব্যর্থ হয়েছে</span>
                          )}
                          <select
                            value={providerSel[o.id] || ''}
                            onChange={(e) => setProviderSel({ ...providerSel, [o.id]: e.target.value })}
                            style={{ width: 'auto' }}
                          >
                            <option value="">কুরিয়ার বাছুন</option>
                            <option value="steadfast">Steadfast</option>
                            <option value="pathao">Pathao</option>
                          </select>
                          <button type="button" className="btn" disabled={busyId === o.id}
                            onClick={() => sendCourier(o)}>
                            {busyId === o.id ? 'পাঠানো হচ্ছে…' : 'কুরিয়ারে পাঠান'}
                          </button>
                        </span>
                      )}
                    </td>
                    <td>
                      <select value={normalizeStatus(o.status)} onChange={(e) => setStatus(o.id, e.target.value)} style={{ width: 'auto' }}>
                        {ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                    </td>
                    <td>
                      <Link href={`/dashboard/orders/${o.id}/invoice`} target="_blank">ইনভয়েস</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
