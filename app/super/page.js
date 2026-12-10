'use client';
import { useEffect, useState } from 'react';

async function action(body) {
  const res = await fetch('/api/super/action', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

export default function SuperPage() {
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');
  const [priceForm, setPriceForm] = useState({ p1: '', p2: '', p3: '', p4: '', unlimited: '' });
  const [priceMsg, setPriceMsg] = useState('');
  const [settingsForm, setSettingsForm] = useState({
    supportPhone: '', supportWhatsApp: '', announcement: '', registrationOpen: true,
  });
  const [settingsMsg, setSettingsMsg] = useState('');

  async function load() {
    const res = await fetch('/api/super/data');
    if (res.status === 401) { window.location.href = '/super/login'; return; }
    const d = await res.json();
    setData(d);
    if (d.settings) {
      const p = d.settings.pricing || {};
      setPriceForm({
        p1: p.tiers?.[1] ?? '', p2: p.tiers?.[2] ?? '',
        p3: p.tiers?.[3] ?? '', p4: p.tiers?.[4] ?? '',
        unlimited: p.unlimitedPrice ?? '',
      });
      setSettingsForm({
        supportPhone: d.settings.supportPhone || '',
        supportWhatsApp: d.settings.supportWhatsApp || '',
        announcement: d.settings.announcement || '',
        registrationOpen: d.settings.registrationOpen !== false,
      });
    }
  }
  useEffect(() => { load(); }, []);

  async function savePricing(e) {
    e.preventDefault();
    setPriceMsg('');
    const pricing = Object.fromEntries(
      Object.entries(priceForm).map(([k, v]) => [k, Number(v)]),
    );
    const d = await action({ action: 'savePricing', pricing });
    if (d.error) return setPriceMsg(d.error);
    setPriceMsg('নতুন প্রাইসিং সেভ হয়েছে — এখন থেকে বিলিং ও সব দাম-দেখানো জায়গায় নতুন দাম চলবে।');
    load();
  }
  async function saveSettings(e) {
    e.preventDefault();
    setSettingsMsg('');
    const d = await action({ action: 'saveSettings', settings: settingsForm });
    if (d.error) return setSettingsMsg(d.error);
    setSettingsMsg('সেটিংস সেভ হয়েছে।');
    load();
  }

  async function runBilling() {
    const d = await action({ action: 'runBilling' });
    setMsg(`বিলিং রান হয়েছে — কাটা হয়েছে ${d.summary?.deducted?.length || 0} জনের, ব্যালেন্স কম ${d.summary?.insufficient?.length || 0} জনের।`);
    load();
  }
  async function simulateExpiry(userId) {
    const past = new Date(Date.now() - 6 * 86400000).toISOString();
    await action({ action: 'setPaidThrough', userId, paidThrough: past });
    setMsg('মেয়াদ অতীতে বসানো হয়েছে (লক অবস্থা)। পাবলিক পেজ চেক করুন।');
    load();
  }

  if (!data) return <main style={{ padding: 30 }}><p>লোড হচ্ছে…</p></main>;
  const s = data.stats;
  return (
    <main style={{ maxWidth: 1060, margin: '0 auto', padding: '28px 20px' }}>
      <h1>Super Admin</h1>
      <div className="grid cols3">
        <div className="card"><h2>{s.users}</h2><p className="muted">ইউজার</p></div>
        <div className="card"><h2>{s.pages}</h2><p className="muted">মোট পেজ</p></div>
        <div className="card"><h2>{s.orders}</h2><p className="muted">মোট অর্ডার</p></div>
        <div className="card"><h2>৳{s.walletTotal}</h2><p className="muted">সব ওয়ালেটের মোট ব্যালেন্স</p></div>
        <div className="card"><h2>{s.pendingDeposits}</h2><p className="muted">পেন্ডিং ডিপোজিট</p></div>
        <div className="card"><h2>{s.expiringSoon}</h2><p className="muted">৭ দিনের মধ্যে মেয়াদ শেষ হবে (ইউজার)</p></div>
        <div className="card"><h2>৳{s.monthDepositTotal}</h2><p className="muted">এই মাসের অনুমোদিত ডিপোজিট ({s.monthDepositCount}টি)</p></div>
      </div>

      <div className="card">
        <h3>বিলিং</h3>
        <button className="btn" onClick={runBilling}>এখনই বিলিং রান করুন</button>
        {msg && <p className="ok">{msg}</p>}
      </div>

      <div className="card">
        <h3>প্রাইসিং (প্যাকেজের দাম)</h3>
        <p className="muted">
          এখানে দাম বদলালেই হোমপেজ, ড্যাশবোর্ড ও পরের বিলিং থেকে নতুন দাম চলবে —
          আগের কেটে নেওয়া চার্জ বদলাবে না।
          {data.settings?.pricingUpdatedAt && (
            <> সর্বশেষ আপডেট: {new Date(data.settings.pricingUpdatedAt).toLocaleString('bn-BD')}।</>
          )}
        </p>
        <form onSubmit={savePricing}>
          <div className="grid cols3">
            {[['p1', '১ পেজ (৳/মাস)'], ['p2', '২ পেজ (৳/মাস)'], ['p3', '৩ পেজ (৳/মাস)'],
              ['p4', '৪ পেজ (৳/মাস)'], ['unlimited', 'আনলিমিটেড পেজ (৳/মাস)']].map(([k, label]) => (
              <div key={k}>
                <label>{label}</label>
                <input type="number" min="1" step="1" required value={priceForm[k]}
                  onChange={(e) => setPriceForm({ ...priceForm, [k]: e.target.value })} />
              </div>
            ))}
          </div>
          {priceMsg && <p className={priceMsg.includes('সেভ হয়েছে') ? 'ok' : 'error'}>{priceMsg}</p>}
          <p><button className="btn" type="submit">প্রাইসিং সেভ করুন</button></p>
        </form>
      </div>

      <div className="card">
        <h3>সিস্টেম সেটিংস</h3>
        <form onSubmit={saveSettings}>
          <label>সাপোর্ট ফোন নম্বর (ইউজার ড্যাশবোর্ডে দেখাবে)</label>
          <input value={settingsForm.supportPhone} placeholder="যেমন: 01700000000"
            onChange={(e) => setSettingsForm({ ...settingsForm, supportPhone: e.target.value })} />
          <label>সাপোর্ট WhatsApp নম্বর</label>
          <input value={settingsForm.supportWhatsApp} placeholder="যেমন: 8801700000000"
            onChange={(e) => setSettingsForm({ ...settingsForm, supportWhatsApp: e.target.value })} />
          <label>ঘোষণা (সব ইউজারের ড্যাশবোর্ডের উপরে দেখাবে — খালি রাখলে দেখাবে না)</label>
          <textarea rows={2} value={settingsForm.announcement}
            onChange={(e) => setSettingsForm({ ...settingsForm, announcement: e.target.value })} />
          <p>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600 }}>
              <input type="checkbox" style={{ width: 'auto' }} checked={settingsForm.registrationOpen}
                onChange={(e) => setSettingsForm({ ...settingsForm, registrationOpen: e.target.checked })} />
              নতুন রেজিস্ট্রেশন চালু আছে
            </label>
          </p>
          {settingsMsg && <p className={settingsMsg.includes('সেভ হয়েছে') ? 'ok' : 'error'}>{settingsMsg}</p>}
          <p><button className="btn" type="submit">সেটিংস সেভ করুন</button></p>
        </form>
      </div>

      <div className="card">
        <h3>ডিপোজিট রিকোয়েস্ট</h3>
        {data.deposits.length === 0 && <p className="muted">কোনো ডিপোজিট নেই।</p>}
        <table>
          <thead><tr><th>ইউজার</th><th>মাধ্যম</th><th>TrxID</th><th>পরিমাণ</th><th>স্ট্যাটাস</th><th>অ্যাকশন</th></tr></thead>
          <tbody>
            {data.deposits.map((d) => (
              <tr key={d.id}>
                <td>{d.userEmail}</td><td>{d.method}</td><td>{d.trxId}</td><td>৳{d.amount}</td><td>{d.status}</td>
                <td>
                  {d.status === 'pending' && (<>
                    <button className="btn small" onClick={async () => { await action({ action: 'approveDeposit', id: d.id }); load(); }}>অনুমোদন</button>{' '}
                    <button className="btn danger small" onClick={async () => { await action({ action: 'rejectDeposit', id: d.id }); load(); }}>বাতিল</button>
                  </>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>কাস্টম ডোমেইন</h3>
        <p className="muted">
          VERCEL_API_TOKEN সেট না থাকলে, "অপেক্ষমাণ" ডোমেইনগুলো Vercel প্রজেক্টে
          (Settings → Domains) হাতে যোগ করতে হবে — নাহলে DNS ঠিক থাকলেও ডোমেইনটি
          সার্ভারে চালু হবে না।
        </p>
        {(!data.customDomains || data.customDomains.length === 0) && <p className="muted">কোনো কাস্টম ডোমেইন যোগ হয়নি।</p>}
        {data.customDomains?.length > 0 && (
          <table>
            <thead><tr><th>ডোমেইন</th><th>স্ট্যাটাস</th><th>পেজ</th><th>ইউজার</th><th>যোগ হয়েছে</th></tr></thead>
            <tbody>
              {data.customDomains.map((d) => (
                <tr key={d.hostname}>
                  <td>{d.hostname}</td>
                  <td>{d.status === 'active' ? '✅ সক্রিয়' : '⏳ অপেক্ষমাণ'}</td>
                  <td>{d.pageTitle} <span className="muted">(/s/{d.slug})</span></td>
                  <td>{d.userEmail}</td>
                  <td>{d.addedAt ? new Date(d.addedAt).toLocaleDateString('bn-BD') : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>ইউজার তালিকা</h3>
        <table>
          <thead><tr><th>নাম / ইমেইল</th><th>স্ট্যাটাস</th><th>পেজ</th><th>মেয়াদ</th><th>ওয়ালেট</th><th>অ্যাকশন</th></tr></thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}<br /><span className="muted">{u.email}</span></td>
                <td>{u.suspended ? '⛔ সাসপেন্ডেড' : u.status}</td>
                <td>{u.pageCount}</td>
                <td>{new Date(u.paidThrough).toLocaleDateString('bn-BD')}</td>
                <td>৳{u.walletBalance}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn secondary small" onClick={async () => { await action({ action: 'extendUser', userId: u.id }); load(); }}>+৩০ দিন</button>{' '}
                  <button className="btn secondary small" onClick={async () => { await action({ action: 'setSuspended', userId: u.id, suspended: !u.suspended }); load(); }}>
                    {u.suspended ? 'চালু করুন' : 'সাসপেন্ড'}
                  </button>{' '}
                  <button className="btn danger small" onClick={() => simulateExpiry(u.id)}>মেয়াদ শেষ টেস্ট</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
