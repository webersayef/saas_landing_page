'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { buildWhatsappLink } from '@/lib/incomplete';
import { SkeletonTable } from '@/components/Skeleton';

// Incomplete Orders dashboard (Phase 6B, demo-parity skin — PARITY-MAP
// §3.16 / step B9): customers who filled the order form but never
// submitted, captured silently by the public page. Pending leads are
// the recoverable pile; converted ones are kept apart; discarded ones
// can be restored or deleted. Actions update local state in place
// (with a save-ok / form-error message), then reconcile with a
// no-store refetch — never a silent page reload. Capture settings
// (delay, WhatsApp template, Telegram) live in Settings.
const TABS = [
  ['pending', 'অপেক্ষমাণ'],
  ['converted', 'কনভার্টেড'],
  ['discarded', 'বাদ দেওয়া'],
];
const STATUS_CHIP = {
  pending: ['chip chip-warn', 'অপেক্ষমাণ'],
  converted: ['chip chip-ok', 'কনভার্টেড'],
  discarded: ['chip chip-bad', 'বাদ দেওয়া'],
};
const ACTION_OK = {
  discarded: 'লিডটি বাদ দেওয়া হয়েছে।',
  pending: 'লিডটি পুনরুদ্ধার করা হয়েছে।',
  delete: 'লিডটি মুছে ফেলা হয়েছে।',
};
const bn = (n) => Number(n || 0).toLocaleString('bn-BD');

export default function IncompletePage() {
  const [leads, setLeads] = useState([]);
  const [template, setTemplate] = useState('');
  const [shopName, setShopName] = useState('');
  const [tab, setTab] = useState('pending');
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  async function load() {
    try {
      const res = await fetch('/api/me/incomplete', { cache: 'no-store' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'তালিকা লোড করা যায়নি।');
      setLeads(d.leads || []);
      setTemplate(d.whatsappTemplate || '');
      setShopName(d.shopName || '');
      return true;
    } catch (e) {
      setErrMsg(e.message || 'তালিকা লোড করা যায়নি।');
      return false;
    } finally {
      setLoaded(true);
    }
  }
  useEffect(() => { load(); }, []);

  async function act(id, action) {
    setOkMsg('');
    setErrMsg('');
    setBusyId(id);
    try {
      const res = action === 'delete'
        ? await fetch('/api/me/incomplete', {
            method: 'DELETE', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
          })
        : await fetch('/api/me/incomplete', {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, status: action }),
          });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErrMsg(d.error || 'কাজটি করা যায়নি।');
        return;
      }
      // In-place update first so the row moves/disappears immediately…
      setLeads((prev) => action === 'delete'
        ? prev.filter((l) => l.id !== id)
        : prev.map((l) => (l.id === id ? { ...l, status: action } : l)));
      setOkMsg(ACTION_OK[action] || 'হয়ে গেছে।');
      // …then reconcile with the server (no-store). A failed refetch
      // keeps the in-place state; the error is shown, not hidden.
      await load();
    } catch {
      setErrMsg('কাজটি করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setBusyId('');
    }
  }

  const counts = useMemo(() => {
    const c = { pending: 0, converted: 0, discarded: 0 };
    for (const l of leads) if (c[l.status] !== undefined) c[l.status] += 1;
    return c;
  }, [leads]);
  const shown = useMemo(() => leads.filter((l) => l.status === tab), [leads, tab]);
  const potential = useMemo(
    () => leads.filter((l) => l.status === 'pending').reduce((s, l) => s + (Number(l.subtotal) || 0), 0),
    [leads]
  );

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">ইনকমপ্লিট অর্ডার</h1>
      </div>
      <p className="settings-note">
        যেসব কাস্টমার অর্ডার ফর্মে নাম-ফোন লিখেও অর্ডার সম্পন্ন করেননি — তাদের তথ্য এখানে
        অটো সেভ থাকে। WhatsApp-এ মেসেজ পাঠিয়ে অর্ডারটি রিকভার করতে পারেন।
        ক্যাপচার সেটিংস (সময়, WhatsApp মেসেজ, Telegram) আছে{' '}
        <Link href="/dashboard/settings">সেটিংস পেজে</Link>।
      </p>

      <div className="admin-stats incomplete-stats">
        <div className={`admin-stat${counts.pending > 0 ? ' warn' : ''}`}>
          <b>{bn(counts.pending)}</b><span>অপেক্ষমাণ লিড</span>
        </div>
        <div className="admin-stat">
          <b>৳{bn(potential)}</b><span>সম্ভাব্য মূল্য</span>
        </div>
        <div className="admin-stat">
          <b>{bn(counts.converted)}</b><span>কনভার্টেড</span>
        </div>
        <div className="admin-stat">
          <b>{bn(counts.discarded)}</b><span>বাদ দেওয়া</span>
        </div>
      </div>

      {okMsg && <p className="save-ok">{okMsg}</p>}
      {errMsg && <p className="form-error">{errMsg}</p>}

      <div className="status-tabs inc-navpills">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'on' : ''}
            onClick={() => setTab(key)}
          >
            {label} ({bn(counts[key] || 0)})
          </button>
        ))}
      </div>

      {!loaded ? (
        <SkeletonTable />
      ) : shown.length === 0 ? (
        <p className="admin-empty">এই তালিকায় কোনো লিড নেই।</p>
      ) : (
        <div className="table-wrap">
          <table className="incomplete-table zebra-table">
            <thead>
              <tr>
                <th>কাস্টমার</th>
                <th>ঠিকানা</th>
                <th>আইটেম</th>
                <th>মোট</th>
                <th>পেজ / সময়</th>
                <th>স্ট্যাটাস</th>
                <th>অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => {
                const wa = buildWhatsappLink(l, { template, site: shopName });
                const itemLine = (l.items || [])
                  .map((it) => `${it.name} × ${bn(it.quantity)}`)
                  .join(', ');
                const [chipClass, chipLabel] = STATUS_CHIP[l.status] || ['chip', l.status];
                const busy = busyId === l.id;
                return (
                  <tr key={l.id}>
                    <td>
                      <b>{l.customerName || 'নাম নেই'}</b>
                      <div className="cell-sub">
                        {l.phone ? <a href={`tel:${l.phone}`}>{l.phone}</a> : '—'}
                      </div>
                    </td>
                    <td>{l.address || <span className="muted">—</span>}</td>
                    <td>{itemLine || <span className="muted">—</span>}</td>
                    <td className="cell-total">৳{bn(l.subtotal)}</td>
                    <td>
                      {l.pageSlug ? <>/s/{l.pageSlug}</> : <span className="muted">—</span>}
                      <div className="cell-sub">
                        {new Date(l.createdAt).toLocaleString('bn-BD')}
                      </div>
                    </td>
                    <td><span className={chipClass}>{chipLabel}</span></td>
                    <td>
                      {l.status === 'pending' && wa && (
                        <a className="cta-btn add-btn" href={wa} target="_blank" rel="noreferrer">
                          WhatsApp-এ রিকভার করুন
                        </a>
                      )}{' '}
                      {l.status === 'pending' && (
                        <button type="button" className="edit-btn" disabled={busy}
                          onClick={() => act(l.id, 'discarded')}>
                          বাদ দিন
                        </button>
                      )}{' '}
                      {l.status === 'discarded' && (
                        <button type="button" className="edit-btn" disabled={busy}
                          onClick={() => act(l.id, 'pending')}>
                          পুনরুদ্ধার করুন
                        </button>
                      )}{' '}
                      {l.status !== 'converted' && (
                        <button type="button" className="danger-btn" disabled={busy}
                          onClick={() => {
                            if (window.confirm('লিডটি স্থায়ীভাবে মুছে ফেলবেন?')) act(l.id, 'delete');
                          }}>
                          মুছুন
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
