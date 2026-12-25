'use client';
import { useEffect, useState } from 'react';
import { SkeletonPage } from '@/components/Skeleton';
import PricingPackages from '@/components/PricingPackages';
import MfsPay from '@/components/MfsPay';

// Wallet / billing (SaaS-only screen, demo skin — PARITY-MAP §3.3 /
// step B10). Behaviour unchanged: balance, bKash/Nagad deposit
// request, deposit list, ledger. A locked tenant keeps full access
// here — no gating is added by the restyle.
const TYPE_BN = { deposit: 'ডিপোজিট', subscription: 'সাবস্ক্রিপশন', adjustment: 'সমন্বয়' };
const METHOD_BN = { bKash: 'বিকাশ', Nagad: 'নগদ', Rocket: 'রকেট' };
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
  const [payForm, setPayForm] = useState({ method: 'bKash', trxId: '' });
  const [payMsg, setPayMsg] = useState('');
  const [selectedId, setSelectedId] = useState('');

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
  useEffect(() => {
    load();
    const q = new URLSearchParams(window.location.search);
    if (q.get('package')) setSelectedId(q.get('package'));
  }, []);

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

  async function submitPayment(e) {
    e.preventDefault();
    setPayMsg('');
    setBusy(true);
    try {
      const res = await fetch('/api/me/package-payment', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageId: selectedId, ...payForm }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setPayMsg(d.error || 'ভুল হয়েছে।'); return; }
      setPayMsg('পেমেন্ট জমা হয়েছে — যাচাই শেষে অনুমোদন হলেই প্যাকেজ চালু হয়ে যাবে।');
      setPayForm({ method: 'bKash', trxId: '' });
      await load();
    } catch { setPayMsg('রিকোয়েস্ট পাঠানো যায়নি। আবার চেষ্টা করুন।'); }
    finally { setBusy(false); }
  }

  async function autoPay(payload) {
    setBusy(true);
    try {
      const res = await fetch('/api/payments/piprapay/create', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.url) { setPayMsg(d.error || 'অটো পেমেন্ট শুরু হয়নি।'); return; }
      window.location.href = d.url;
    } catch { setPayMsg('অটো পেমেন্ট শুরু হয়নি — আবার চেষ্টা করুন।'); }
    finally { setBusy(false); }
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
  const selected = (data.packages || []).find((x) => x.id === selectedId) || null;
  const numbers = data.paymentNumbers || {};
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

      {data.plan && (
        <section className="settings-group">
          <h2>আমার প্যাকেজ</h2>
          <p className="settings-note">
            <b>{data.plan.name}</b> · ৳{bn(data.plan.price)}/মাস · পেজ:{' '}
            <b>{bn(data.pageCount)} / {bn(data.plan.pages)}</b> · এই মাসের অর্ডার:{' '}
            <b>{bn(data.usage?.used)}{data.usage?.limit ? ` / ${bn(data.usage.limit)}` : ' (আনলিমিটেড)'}</b>
            {data.usage?.limit ? ` (${bn(data.usage.percent)}%)` : ''}
          </p>
          {data.usage?.warning && <p className="form-error">🔴 অর্ডার লিমিট প্রায় শেষ — লিমিটের পর আরো ৫০টি গ্রেস চলবে, তারপর নতুন অর্ডার বন্ধ। আপগ্রেড করুন।</p>}
          {data.usage?.over && <p className="form-error">🔴 লিমিট পার — গ্রেসের মধ্যে চলছে, শেষ হলেই নতুন অর্ডার বন্ধ হবে।</p>}
          {data.usage?.blocked && <p className="form-error">🔴 অর্ডার লিমিট সম্পূর্ণ শেষ — নতুন অর্ডার বন্ধ আছে (পেজ চালু আছে)। আপগ্রেড করলেই আবার চালু হবে।</p>}
        </section>
      )}

      <section className="settings-group" id="packages">
        <h2>প্যাকেজ কিনুন / আপগ্রেড করুন</h2>
        <p className="settings-note">
          প্যাকেজ বেছে অটো পেমেন্ট করুন, অথবা বিকাশ/নগদ/রকেটে টাকা পাঠিয়ে TrxID জমা দিন।
          অনুমোদন হলেই নতুন প্যাকেজ চালু হবে।
        </p>
        <PricingPackages packages={data.packages || []} loggedIn compact
          currentPackageId={data.plan?.packageId || ''} />
        <div className="field">
          <label htmlFor="pkg-select">কোন প্যাকেজের পেমেন্ট করছেন?</label>
          <select id="pkg-select" value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}>
            <option value="">প্যাকেজ বেছে নিন</option>
            {(data.packages || []).map((x) => (
              <option key={x.id} value={x.id}>{x.name} — ৳{bn(x.price)}/মাস</option>
            ))}
          </select>
        </div>
        {selected && (
          <form className="form-grid" onSubmit={submitPayment}>
            <MfsPay numbers={numbers} amount={selected.price}
              method={payForm.method}
              onMethod={(m) => setPayForm({ ...payForm, method: m })} />
            {data.piprapayEnabled && (
              <p><button className="cta-btn add-btn" type="button" disabled={busy}
                onClick={() => autoPay({ type: 'package', packageId: selected.id })}>
                অটো পেমেন্ট করুন (৳{bn(selected.price)}) — পেমেন্ট হলেই প্যাকেজ চালু
              </button></p>
            )}
            <div className="field">
              <label htmlFor="pay-trx">TrxID</label>
              <input id="pay-trx" value={payForm.trxId} required
                onChange={(e) => setPayForm({ ...payForm, trxId: e.target.value })} />
            </div>
            {payMsg && <p className={payMsg.includes('জমা হয়েছে') ? 'save-ok' : 'form-error'}>{payMsg}</p>}
            <p><button className="cta-btn add-btn" type="submit" disabled={busy}>
              পেমেন্ট জমা দিন (৳{bn(selected.price)})
            </button></p>
          </form>
        )}
        {(data.planPayments || []).length > 0 && (
          <>
            <h3>প্যাকেজ পেমেন্টের অবস্থা</h3>
            <ul>
              {data.planPayments.map((x) => (
                <li key={x.id}>
                  {x.packageName} — {METHOD_BN[x.method] || x.method} {x.trxId} ·{' '}
                  <b>{STATUS_BN[x.status] || x.status}</b>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="settings-group">
        <h2>ওয়ালেটে টাকা জমা দিন (বিকাশ/নগদ/রকেট)</h2>
        <p className="settings-note">
          আমাদের নম্বরে টাকা পাঠিয়ে নিচে মাধ্যম, TrxID ও পরিমাণ জমা দিন।
        </p>
        <form className="form-grid" onSubmit={submit}>
          <MfsPay numbers={numbers} amount={form.amount}
            method={form.method}
            onMethod={(m) => setForm({ ...form, method: m })} />
          {data.piprapayEnabled && (
            <p><button className="cta-btn add-btn" type="button" disabled={busy}
              onClick={() => autoPay({ type: 'deposit', amount: Number(form.amount) })}>
              অটো পেমেন্টে জমা দিন — পেমেন্ট হলেই ব্যালেন্সে যোগ হবে
            </button></p>
          )}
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
