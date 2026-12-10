'use client';
import { useEffect, useState } from 'react';
import { SkeletonPage } from '@/components/Skeleton';

// Wallet / billing (SaaS-only screen, demo skin — PARITY-MAP §3.3 /
// step B10). Behaviour unchanged: balance, bKash/Nagad deposit
// request, deposit list, ledger. A locked tenant keeps full access
// here — no gating is added by the restyle.
const TYPE_BN = { deposit: 'ডিপোজিট', subscription: 'সাবস্ক্রিপশন', adjustment: 'সমন্বয়' };
const METHOD_BN = { bKash: 'বিকাশ', Nagad: 'নগদ' };
const STATUS_BN = { pending: 'অপেক্ষমাণ', approved: 'অনুমোদিত', rejected: 'বাতিল' };
const bn = (n) => Number(n || 0).toLocaleString('bn-BD');
const when = (t) => {
  const d = t ? new Date(t) : null;
  return d && Number.isFinite(d.getTime()) ? d.toLocaleString('bn-BD') : '—';
};

function statusChip(status) {
  if (status === 'approved') return 'active-badge on';
  if (status === 'pending') return 'chip chip-warn';
  return 'active-badge off';
}

export default function WalletPage() {
  const [data, setData] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [form, setForm] = useState({ method: 'bKash', trxId: '', amount: '' });
  const [msg, setMsg] = useState('');
  const [msgOk, setMsgOk] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const res = await fetch('/api/me/wallet', { cache: 'no-store' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'ওয়ালেট লোড করা যায়নি।');
      setData(d);
      setLoadErr('');
    } catch (e) {
      setLoadErr(e.message || 'ওয়ালেট লোড করা যায়নি।');
    }
  }
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setMsg('');
    setBusy(true);
    try {
      const res = await fetch('/api/me/wallet', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsgOk(false);
        setMsg(d.error || 'ভুল হয়েছে।');
        return;
      }
      setMsgOk(true);
      setMsg('ডিপোজিট রিকোয়েস্ট পাঠানো হয়েছে। যাচাই শেষে ব্যালেন্সে যোগ হবে।');
      setForm({ method: 'bKash', trxId: '', amount: '' });
      await load();
    } catch {
      setMsgOk(false);
      setMsg('রিকোয়েস্ট পাঠানো যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <>
        <div className="page-head"><h1 className="page-title">ওয়ালেট</h1></div>
        {loadErr
          ? <p className="form-error">{loadErr}</p>
          : <SkeletonPage />}
      </>
    );
  }

  const deposits = data.deposits || [];
  const ledger = data.ledger || [];

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">ওয়ালেট</h1>
      </div>

      <div className="admin-stats">
        <div className={`admin-stat${Number(data.balance) <= 0 ? ' warn' : ''}`}>
          <b>৳{bn(data.balance)}</b><span>ওয়ালেট ব্যালেন্স</span>
        </div>
      </div>
      <p className="settings-note">
        আগাম টাকা জমা রাখুন — প্রতি মাসে সাবস্ক্রিপশন এখান থেকেই অটো কেটে যাবে।
      </p>

      <section className="settings-group">
        <h2>টাকা জমা দিন (বিকাশ/নগদ)</h2>
        <p className="settings-note">
          আমাদের নম্বরে টাকা পাঠিয়ে নিচে মাধ্যম, TrxID ও পরিমাণ জমা দিন।
        </p>
        <form className="form-grid" onSubmit={submit}>
          <div className="field">
            <label htmlFor="wallet-method">মাধ্যম</label>
            <select
              id="wallet-method"
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value })}
            >
              <option value="bKash">বিকাশ</option>
              <option value="Nagad">নগদ</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="wallet-trx">TrxID</label>
            <input
              id="wallet-trx"
              value={form.trxId}
              onChange={(e) => setForm({ ...form, trxId: e.target.value })}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="wallet-amount">পরিমাণ (টাকা)</label>
            <input
              id="wallet-amount"
              type="number"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
            />
          </div>
          {msg && <p className={msgOk ? 'save-ok' : 'form-error'}>{msg}</p>}
          <p>
            <button className="cta-btn add-btn" type="submit" disabled={busy}>
              ডিপোজিট রিকোয়েস্ট পাঠান
            </button>
          </p>
        </form>
      </section>

      <h2 className="section-title">ডিপোজিট রিকোয়েস্ট</h2>
      {deposits.length === 0 ? (
        <p className="admin-empty">কোনো রিকোয়েস্ট নেই।</p>
      ) : (
        <div className="table-wrap">
          <table className="zebra-table">
            <thead>
              <tr>
                <th>মাধ্যম</th>
                <th>TrxID</th>
                <th>পরিমাণ</th>
                <th>তারিখ</th>
                <th>স্ট্যাটাস</th>
              </tr>
            </thead>
            <tbody>
              {deposits.map((d) => (
                <tr key={d.id}>
                  <td>{METHOD_BN[d.method] || d.method}</td>
                  <td>{d.trxId}</td>
                  <td className="cell-total">৳{bn(d.amount)}</td>
                  <td><span className="cell-sub">{when(d.createdAt)}</span></td>
                  <td>
                    <span className={statusChip(d.status)}>
                      {STATUS_BN[d.status] || d.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="section-title">লেনদেনের ইতিহাস</h2>
      {ledger.length === 0 ? (
        <p className="admin-empty">এখনো কোনো লেনদেন হয়নি।</p>
      ) : (
        <div className="table-wrap">
          <table className="zebra-table">
            <thead>
              <tr>
                <th>ধরন</th>
                <th>পরিমাণ</th>
                <th>ব্যালেন্স</th>
                <th>নোট</th>
                <th>তারিখ</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((e) => (
                <tr key={e.id}>
                  <td>{TYPE_BN[e.type] || e.type}</td>
                  <td className="cell-total">
                    {Number(e.amount) > 0 ? '+' : ''}৳{bn(e.amount)}
                  </td>
                  <td>৳{bn(e.balanceAfter)}</td>
                  <td>{e.note || <span className="muted">—</span>}</td>
                  <td><span className="cell-sub">{when(e.createdAt)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
