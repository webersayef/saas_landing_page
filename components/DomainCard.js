'use client';
// Phase 21 — extracted from the page editor so the SAME custom-domain
// card powers both the editor's ডোমেইন tab and the Landing Pages →
// ডোমেইন কানেক্ট tab (one source of truth, no duplicated DNS logic).
// Phase 7 behaviour unchanged: attach → 'pending' + exact DNS records
// → যাচাই করুন runs the server-side DNS check → 'active'.
import { useState } from 'react';
import { dnsInstructionsFor } from '@/lib/custom-domain';
import { BusyText } from '@/components/Skeleton';

async function api(path, opts) {
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

// Phase 7: connect this page's own custom domain (one per page).
// Attach → 'pending' + the exact DNS records to set → যাচাই করুন runs
// the server-side DNS check and flips it to 'active'.
export default function DomainCard({ pageId, initial }) {
  const [cd, setCd] = useState(initial || null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [vercelAuto, setVercelAuto] = useState(true);

  async function attach(e) {
    e.preventDefault();
    setBusy(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/domains', {
      method: 'POST', body: JSON.stringify({ pageId, domain: input }),
    });
    setBusy(false);
    if (data.error) return setErrMsg(data.error);
    setCd(data.customDomain);
    setVercelAuto(!!data.vercelAutoAttach);
    setInput('');
    setMsg('ডোমেইন যোগ হয়েছে। এখন নিচের DNS রেকর্ডগুলো আপনার ডোমেইনের রেজিস্ট্রারে বসান, তারপর "যাচাই করুন" চাপুন।');
  }
  async function verify() {
    setBusy(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/domains', {
      method: 'PATCH', body: JSON.stringify({ pageId }),
    });
    setBusy(false);
    if (data.error) return setErrMsg(data.error);
    setCd(data.customDomain);
    setVercelAuto(!!data.vercelAutoAttach);
    setMsg(data.message || '');
  }
  async function removeDomain() {
    if (!confirm('কাস্টম ডোমেইনটি সরিয়ে ফেলবেন? এরপর ডোমেইনটিতে পেজ আর খুলবে না।')) return;
    setBusy(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/domains', {
      method: 'DELETE', body: JSON.stringify({ pageId }),
    });
    setBusy(false);
    if (data.error) return setErrMsg(data.error);
    setCd(null);
    setMsg('কাস্টম ডোমেইন সরানো হয়েছে।');
  }

  const instructions = cd ? dnsInstructionsFor(cd.hostname) : null;
  return (
    <div className="settings-group">
      <h2 className="section-title">কাস্টম ডোমেইন</h2>
      {!cd ? (
        <form onSubmit={attach}>
          <p className="settings-note">
            নিজের কেনা ডোমেইনে এই পেজটি চালান — যেমন yourshop.com। ফ্রি সাবডোমেইন
            (নাম.funnelbd.com) আগের মতোই থাকবে।
          </p>
          <div className="field">
            <label>আপনার ডোমেইন</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input value={input} onChange={(e) => setInput(e.target.value)}
                placeholder="yourshop.com" style={{ flex: 1, minWidth: 200 }} />
              <button className="cta-btn add-btn" type="submit" disabled={busy || !input.trim()}>
                {busy ? <BusyText>যোগ হচ্ছে…</BusyText> : 'ডোমেইন যোগ করুন'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <>
          <p style={{ marginTop: 0 }}>
            <b>{cd.hostname}</b>{' '}
            {cd.status === 'active'
              ? <span className="active-badge on">সক্রিয়</span>
              : <span className="active-badge off">অপেক্ষমাণ — DNS যাচাই বাকি</span>}
          </p>
          <p className="settings-note">
            আপনার ডোমেইনের রেজিস্ট্রারে (যেখান থেকে ডোমেইন কিনেছেন) এই DNS রেকর্ডগুলো বসান:
          </p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>টাইপ</th><th>নাম (Name)</th><th>মান (Value)</th><th></th></tr></thead>
              <tbody>
                {instructions.records.map((r, i) => (
                  <tr key={i}><td><b>{r.type}</b></td><td>{r.name}</td><td>{r.value}</td><td className="muted">{r.note}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {!vercelAuto && (
            <p className="settings-note">
              নোট: DNS বসানোর পর ডোমেইনটি সার্ভারে চালু হতে কিছুটা সময় লাগতে পারে —
              দেরি হলে সাপোর্টে জানান।
            </p>
          )}
          {cd.lastCheckedAt && (
            <p className="muted">সর্বশেষ যাচাই: {new Date(cd.lastCheckedAt).toLocaleString('bn-BD')}</p>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="cta-btn add-btn" onClick={verify} disabled={busy}>
              {busy ? <BusyText>যাচাই হচ্ছে…</BusyText> : 'যাচাই করুন'}
            </button>
            {cd.status === 'active' && (
              <a className="edit-btn" href={`https://${cd.hostname}`} target="_blank" rel="noreferrer">ডোমেইনে দেখুন ↗</a>
            )}
            <button type="button" className="danger-btn" onClick={removeDomain} disabled={busy}>ডোমেইন সরান</button>
          </div>
        </>
      )}
      {msg && <p className="save-ok">{msg}</p>}
      {errMsg && <p className="form-error">{errMsg}</p>}
    </div>
  );
}
