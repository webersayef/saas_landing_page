'use client';
import { useEffect, useMemo, useState } from 'react';
import { buildWhatsappLink } from '@/lib/incomplete';

// Incomplete Orders dashboard (Phase 6B — the demo's /admin/incomplete
// adapted to the SaaS dashboard style): customers who filled the
// order form but never submitted, captured silently by the public
// page. Pending leads are the recoverable pile; converted ones are
// kept apart; discarded ones can be restored or deleted.
const TABS = [
  ['pending', 'অপেক্ষমাণ'],
  ['converted', 'কনভার্টেড'],
  ['discarded', 'বাদ দেওয়া'],
];

export default function IncompletePage() {
  const [leads, setLeads] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, converted: 0, discarded: 0 });
  const [template, setTemplate] = useState('');
  const [shopName, setShopName] = useState('');
  const [tab, setTab] = useState('pending');
  const [msg, setMsg] = useState('');

  async function load() {
    const res = await fetch('/api/me/incomplete', { cache: 'no-store' });
    const d = await res.json().catch(() => ({}));
    setLeads(d.leads || []);
    setCounts(d.counts || { pending: 0, converted: 0, discarded: 0 });
    setTemplate(d.whatsappTemplate || '');
    setShopName(d.shopName || '');
  }
  useEffect(() => { load(); }, []);

  async function act(id, action) {
    setMsg('');
    const res = action === 'delete'
      ? await fetch('/api/me/incomplete', {
          method: 'DELETE', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id }),
        })
      : await fetch('/api/me/incomplete', {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, status: action }),
        });
    if (res.ok) load();
    else {
      const d = await res.json().catch(() => ({}));
      setMsg(d.error || 'কাজটি করা যায়নি।');
    }
  }

  const shown = useMemo(() => leads.filter((l) => l.status === tab), [leads, tab]);
  const potential = useMemo(
    () => leads.filter((l) => l.status === 'pending').reduce((s, l) => s + (l.subtotal || 0), 0),
    [leads]
  );

  return (
    <>
      <h1>ইনকমপ্লিট অর্ডার</h1>
      <p className="muted">
        যেসব কাস্টমার অর্ডার ফর্মে নাম-ফোন লিখেও অর্ডার সম্পন্ন করেননি — তাদের তথ্য এখানে
        অটো সেভ থাকে। WhatsApp-এ মেসেজ পাঠিয়ে অর্ডারটি রিকভার করতে পারেন।
        {counts.pending > 0 && <> অপেক্ষমাণ লিডের সম্ভাব্য মূল্য: <b>৳{potential}</b></>}
      </p>
      {msg && <p style={{ color: '#b91c1c', fontWeight: 600 }}>{msg}</p>}
      <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {TABS.map(([key, label]) => (
          <button key={key} className="btn" onClick={() => setTab(key)}
            style={tab === key ? { outline: '2px solid #2e1065' } : { opacity: 0.75 }}>
            {label} ({counts[key] || 0})
          </button>
        ))}
      </p>
      {shown.length === 0 && <p className="muted">এই তালিকায় কোনো লিড নেই।</p>}
      {shown.map((l) => {
        const wa = buildWhatsappLink(l, { template, site: shopName });
        const itemLine = (l.items || []).map((it) => `${it.name} × ${it.quantity}`).join(', ');
        return (
          <div className="card" key={l.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <b>{l.customerName}</b>
              {l.status === 'converted' && <span className="chip chip-ok">কনভার্টেড</span>}
              {l.status === 'discarded' && <span className="chip chip-bad">বাদ দেওয়া</span>}
              {l.status === 'pending' && <span className="chip chip-warn">অপেক্ষমাণ</span>}
            </div>
            <p style={{ margin: '6px 0' }}>
              📞 <a href={`tel:${l.phone}`}>{l.phone}</a>
              {l.address && <> · 🏠 {l.address}</>}
            </p>
            <p className="muted" style={{ margin: '4px 0' }}>
              {itemLine && <>{itemLine} · </>}
              মোট: <b>৳{l.subtotal}</b>
              {l.pageSlug && <> · পেজ: {l.pageSlug}</>}
              {' · '}{new Date(l.createdAt).toLocaleString()}
            </p>
            <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0 0' }}>
              {l.status === 'pending' && wa && (
                <a className="btn" href={wa} target="_blank" rel="noreferrer">💬 WhatsApp-এ রিকভার করুন</a>
              )}
              {l.status === 'pending' && (
                <button className="btn" onClick={() => act(l.id, 'discarded')}>বাদ দিন</button>
              )}
              {l.status === 'discarded' && (
                <button className="btn" onClick={() => act(l.id, 'pending')}>পুনরুদ্ধার করুন</button>
              )}
              {l.status !== 'converted' && (
                <button className="btn" onClick={() => {
                  if (window.confirm('লিডটি স্থায়ীভাবে মুছে ফেলবেন?')) act(l.id, 'delete');
                }}>মুছুন</button>
              )}
            </p>
          </div>
        );
      })}
    </>
  );
}
