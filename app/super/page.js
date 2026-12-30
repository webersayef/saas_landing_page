'use client';
import { useEffect, useState } from 'react';
import { SkeletonPage } from '@/components/Skeleton';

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
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '', role: 'support', permissions: [] });
  const [adminMsg, setAdminMsg] = useState('');
  const [demoList, setDemoList] = useState(null);
  const [pkgList, setPkgList] = useState(null);
  const [pkgTab, setPkgTab] = useState(1);
  const [pkgMsg, setPkgMsg] = useState('');
  const [payNumbers, setPayNumbers] = useState({ bKash: '', Nagad: '', Rocket: '' });
  const [demoMsg, setDemoMsg] = useState('');
  const [legalForm, setLegalForm] = useState(null);
  const [legalMsg, setLegalMsg] = useState('');

  const me = data?.me;
  const can = (p) => !!me?.permissions?.includes(p);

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
      setDemoList(d.settings.demoTemplates || null);
      setPkgList(d.settings.packages || null);
      setPayNumbers(d.settings.paymentNumbers || { bKash: '', Nagad: '', Rocket: '' });
      setSettingsForm({
        supportPhone: d.settings.supportPhone || '',
        supportWhatsApp: d.settings.supportWhatsApp || '',
        announcement: d.settings.announcement || '',
        registrationOpen: d.settings.registrationOpen !== false,
      });
      setLegalForm(d.settings.legalPages || null);
    }
  }
  useEffect(() => { load(); }, []);

  // When the role select changes, prefill the permission checkboxes
  // from that role's preset (the master can still adjust them).
  useEffect(() => {
    const preset = data?.adminMeta?.rolePresets?.[adminForm.role]?.permissions;
    if (preset) setAdminForm((f) => ({ ...f, permissions: [...preset] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminForm.role, data?.adminMeta]);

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
  function pkgPatch(id, patch) {
    setPkgList((list) => (list || []).map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  async function savePackages() {
    setPkgMsg('');
    const packages = (pkgList || []).map((x) => ({
      ...x,
      price: Number(x.price),
      orderLimit: x.orderLimit === '' || x.orderLimit === null ? null : Number(x.orderLimit),
      features: Array.isArray(x.features) ? x.features : String(x.features || '').split('\n'),
    }));
    const d = await action({ action: 'savePackages', packages });
    if (d.error) return setPkgMsg(d.error);
    const n = await action({ action: 'savePaymentNumbers', paymentNumbers: payNumbers });
    if (n.error) return setPkgMsg(n.error);
    setPkgMsg('প্যাকেজ ও পেমেন্ট নম্বর সেভ হয়েছে — হোমপেজে এখন এগুলোই দেখাবে।');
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

  async function saveLegal() {
    setLegalMsg('');
    const d = await action({ action: 'saveSettings', settings: { legalPages: legalForm } });
    if (d.error) return setLegalMsg(d.error);
    setLegalMsg('পেজগুলো সেভ হয়েছে — সাইটে এখন নতুন লেখাই দেখাবে।');
    load();
  }
  async function runBilling() {
    const d = await action({ action: 'runBilling' });
    if (d.error) return setMsg(d.error);
    setMsg(`বিলিং রান হয়েছে — কাটা হয়েছে ${d.summary?.deducted?.length || 0} জনের, ব্যালেন্স কম ${d.summary?.insufficient?.length || 0} জনের।`);
    load();
  }
  async function simulateExpiry(userId) {
    const past = new Date(Date.now() - 6 * 86400000).toISOString();
    await action({ action: 'setPaidThrough', userId, paidThrough: past });
    setMsg('মেয়াদ অতীতে বসানো হয়েছে (লক অবস্থা)। পাবলিক পেজ চেক করুন।');
    load();
  }
  async function logout() {
    await fetch('/api/super/logout', { method: 'POST' });
    window.location.href = '/super/login';
  }

  // Phase 40: demo template card manager (homepage + picker).
  function demoMove(i, dir) {
    setDemoList((list) => {
      const next = [...(list || [])];
      const j = i + dir;
      if (j < 0 || j >= next.length) return list;
      [next[i], next[j]] = [next[j], next[i]];
      return next.map((t, n) => ({ ...t, sort: n + 1 }));
    });
  }
  function demoPatch(i, patch) {
    setDemoList((list) => (list || []).map((t, n) => (n === i ? { ...t, ...patch } : t)));
  }
  function demoAdd() {
    const opt = data.templateOptions?.[0];
    if (!opt) return;
    setDemoList((list) => [...(list || []), {
      key: `${opt.id}-${Date.now().toString(36)}`, templateId: opt.id,
      name: 'ল্যান্ডিং পেজ', photoUrl: `/api/img/template-thumbs/${opt.id}.jpg?v=4`,
      previewUrl: '', visible: true, sort: (list || []).length + 1,
    }]);
  }
  async function demoUpload(i, file) {
    if (!file) return;
    setDemoMsg('ছবি আপলোড হচ্ছে…');
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/super/upload', { method: 'POST', body: fd });
    const d = await res.json().catch(() => ({}));
    if (!res.ok || !d.url) return setDemoMsg(d.error || 'আপলোড করা যায়নি।');
    demoPatch(i, { photoUrl: d.url });
    setDemoMsg('ছবি আপলোড হয়েছে — এখন সেভ করুন।');
  }
  async function saveDemo() {
    setDemoMsg('');
    const d = await action({ action: 'saveDemoTemplates', demoTemplates: demoList || [] });
    if (d.error) return setDemoMsg(d.error);
    setDemoMsg('ডেমো টেমপ্লেট সেভ হয়েছে — হোমপেজ ও পিকারে এখন এগুলোই দেখাবে।');
    load();
  }

  async function createAdmin(e) {
    e.preventDefault();
    setAdminMsg('');
    const d = await action({ action: 'createAdmin', ...adminForm });
    if (d.error) return setAdminMsg(d.error);
    setAdminMsg('নতুন অ্যাডমিন তৈরি হয়েছে — তিনি এখন নিজের ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।');
    setAdminForm({ name: '', email: '', password: '', role: 'support', permissions: [] });
    load();
  }
  async function toggleAdmin(a) {
    const d = await action({ action: 'setAdminStatus', adminId: a.id, disabled: a.status !== 'disabled' });
    if (d.error) return setAdminMsg(d.error);
    load();
  }
  async function resetAdminPw(a) {
    const pw = window.prompt(`${a.name} (${a.email})-এর নতুন পাসওয়ার্ড দিন (কমপক্ষে ৮ অক্ষর):`);
    if (!pw) return;
    const d = await action({ action: 'resetAdminPassword', adminId: a.id, password: pw });
    setAdminMsg(d.error || 'পাসওয়ার্ড রিসেট হয়েছে।');
    load();
  }
  async function deleteAdminRow(a) {
    if (!window.confirm(`${a.name} (${a.email})-কে স্থায়ীভাবে মুছে ফেলবেন?`)) return;
    const d = await action({ action: 'deleteAdmin', adminId: a.id });
    if (d.error) return setAdminMsg(d.error);
    load();
  }
  async function applyRole(a, role) {
    const preset = data?.adminMeta?.rolePresets?.[role]?.permissions || [];
    const d = await action({ action: 'updateAdmin', adminId: a.id, role, permissions: preset });
    if (d.error) return setAdminMsg(d.error);
    load();
  }

  if (!data) return <main style={{ padding: 30 }}><SkeletonPage /></main>;
  const s = data.stats;
  const labels = data.adminMeta?.permissionLabels || {};
  return (
    <main style={{ maxWidth: 1060, margin: '0 auto', padding: '28px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <h1>Super Admin</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="muted">
            লগইন করেছেন: <strong>{me?.name}</strong>
            {me?.kind === 'master' ? ' (মাস্টার)' : me?.email ? ` (${me.email})` : ''}
          </span>
          <button className="btn secondary small" onClick={logout}>লগআউট</button>
        </div>
      </div>

      {data?.otp && !data.otp.enabled && (
        <div className="banner amber" role="status">
          ⚠️ ইমেইল OTP এখন বন্ধ আছে — {data.otp.required && !data.otp.resend
            ? 'REQUIRE_EMAIL_VERIFICATION চালু থাকলেও RESEND_API_KEY নেই, তাই কেউ আটকাবে না; Resend সেটআপ হলেই OTP চালু হবে।'
            : 'চালু করতে Vercel-এ RESEND_API_KEY বসিয়ে REQUIRE_EMAIL_VERIFICATION=true করুন। ততদিন রেজিস্টার/লগইন OTP ছাড়াই চলবে।'}
        </div>
      )}
      {data?.otp?.enabled && (
        <div className="banner" role="status">✅ ইমেইল OTP চালু আছে — রেজিস্টারে ও নতুন ডিভাইসে লগইনে কোড লাগবে, একই ডিভাইসে ৩০ দিন লাগবে না।</div>
      )}

      {s && (
        <div className="grid cols3">
          <div className="card"><h2>{s.users}</h2><p className="muted">ইউজার</p></div>
          <div className="card"><h2>{s.pages}</h2><p className="muted">মোট পেজ</p></div>
          <div className="card"><h2>{s.orders}</h2><p className="muted">মোট অর্ডার</p></div>
          <div className="card"><h2>৳{s.walletTotal}</h2><p className="muted">সব ওয়ালেটের মোট ব্যালেন্স</p></div>
          <div className="card"><h2>{s.pendingDeposits}</h2><p className="muted">পেন্ডিং ডিপোজিট</p></div>
          <div className="card"><h2>{s.expiringSoon}</h2><p className="muted">৭ দিনের মধ্যে মেয়াদ শেষ হবে (ইউজার)</p></div>
          <div className="card"><h2>৳{s.monthDepositTotal}</h2><p className="muted">এই মাসের অনুমোদিত ডিপোজিট ({s.monthDepositCount}টি)</p></div>
        </div>
      )}

      {can('billing') && (
        <div className="card">
          <h3>বিলিং</h3>
          <button className="btn" onClick={runBilling}>এখনই বিলিং রান করুন</button>
          {msg && <p className="ok">{msg}</p>}
        </div>
      )}

      {can('pricing') && data.settings && pkgList && (
        <div className="card">
          <h3>প্যাকেজ (হোমপেজের বক্সগুলো)</h3>
          <p className="muted">
            ট্যাব বেছে প্রতিটা বক্সের নাম, অর্ডার লিমিট (খালি = আনলিমিটেড),
            দাম ও ফিচার বদলান — সেভ করলেই হোমপেজে নতুনটা দেখাবে।
            চলমান সাবস্ক্রাইবারের লিমিট বদলাবে না।
          </p>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            {[1, 2, 3].map((n) => (
              <button key={n} type="button"
                className={`btn small${pkgTab === n ? '' : ' secondary'}`}
                onClick={() => setPkgTab(n)}>{n}টা পেজ</button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 14 }}>
            {pkgList.filter((x) => x.pages === pkgTab).map((x) => (
              <div key={x.id} style={{ border: '1.5px solid #e3d9f7', borderRadius: 16, padding: 16, display: 'grid', gap: 8 }}>
                <label>বক্সের নাম</label>
                <input value={x.name} onChange={(e) => pkgPatch(x.id, { name: e.target.value })} />
                <label>অর্ডার লিমিট / মাসে (খালি = আনলিমিটেড)</label>
                <input type="number" min="1" step="1" value={x.orderLimit ?? ''}
                  placeholder="আনলিমিটেড"
                  onChange={(e) => pkgPatch(x.id, { orderLimit: e.target.value })} />
                <label>দাম (৳/মাস)</label>
                <input type="number" min="1" step="1" value={x.price}
                  onChange={(e) => pkgPatch(x.id, { price: e.target.value })} />
                <label>ফিচার (প্রতি লাইনে একটা)</label>
                <textarea rows={6}
                  value={Array.isArray(x.features) ? x.features.join('\n') : x.features}
                  onChange={(e) => pkgPatch(x.id, { features: e.target.value })} />
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 600 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={!!x.popular}
                    onChange={(e) => pkgPatch(x.id, { popular: e.target.checked })} />
                  সবচেয়ে জনপ্রিয়
                </label>
              </div>
            ))}
          </div>
          <h4 style={{ marginTop: 20 }}>পেমেন্ট নম্বর (ম্যানুয়াল বিকাশ/নগদ/রকেট)</h4>
          <div className="grid cols3">
            {[['bKash', 'বিকাশ নম্বর'], ['Nagad', 'নগদ নম্বর'], ['Rocket', 'রকেট নম্বর']].map(([k, label]) => (
              <div key={k}>
                <label>{label}</label>
                <input value={payNumbers[k] || ''} placeholder="01700000000"
                  onChange={(e) => setPayNumbers({ ...payNumbers, [k]: e.target.value })} />
              </div>
            ))}
          </div>
          {pkgMsg && <p className={pkgMsg.includes('সেভ হয়েছে') ? 'ok' : 'error'}>{pkgMsg}</p>}
          <p><button className="btn" type="button" onClick={savePackages}>প্যাকেজ ও নম্বর সেভ করুন</button></p>
        </div>
      )}

      {can('settings') && data.settings && (
        <div className="card">
          <h3>সিস্টেম সেটিংস</h3>
          <form onSubmit={saveSettings}>
            <label>সাপোর্ট ফোন নম্বর (ইউজার ড্যাশবোর্ডে দেখাবে)</label>
            <input value={settingsForm.supportPhone} placeholder="যেমন: 01700000000"
              onChange={(e) => setSettingsForm({ ...settingsForm, supportPhone: e.target.value })} />
            <label>সাপোর্ট WhatsApp নম্বর (হোমপেজের সাপোর্ট বাটনেও এটাই যাবে)</label>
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
      )}


      {can('settings') && legalForm && (
        <div className="card">
          <h3>Terms / Privacy / Refund পেজ</h3>
          <p className="muted">প্রতিটা পেজের শিরোনাম ও লেখা এখান থেকে বদলান — সেভ করলেই সাইটে বদলে যাবে। ফাঁকা লাইন দিলে নতুন প্যারা হবে।</p>
          {[['terms', 'শর্তাবলী', '/terms'], ['privacy', 'গোপনীয়তা নীতি', '/privacy'], ['refund', 'রিফান্ড নীতি', '/refund']].map(([k, label, href]) => (
            <div key={k} style={{ borderTop: '1px solid #eee', padding: '14px 0' }}>
              <label>{label} — শিরোনাম (<a href={href} target="_blank" rel="noreferrer">{href}</a>)</label>
              <input value={legalForm[k]?.title || ''} onChange={(e) => setLegalForm({ ...legalForm, [k]: { ...legalForm[k], title: e.target.value } })} />
              <label>{label} — লেখা</label>
              <textarea rows={10} value={legalForm[k]?.body || ''} onChange={(e) => setLegalForm({ ...legalForm, [k]: { ...legalForm[k], body: e.target.value } })} />
            </div>
          ))}
          {legalMsg && <p className={legalMsg.includes('সেভ হয়েছে') ? 'ok' : 'error'}>{legalMsg}</p>}
          <p><button className="btn" type="button" onClick={saveLegal}>পেজগুলো সেভ করুন</button></p>
        </div>
      )}

      {can('settings') && demoList && (
        <div className="card">
          <h3>হোমপেজ ডেমো টেমপ্লেট</h3>
          <p className="muted">
            হোমপেজ ও টেমপ্লেট পিকারে যেসব কার্ড দেখায়, সেগুলো এখান থেকে বদলান —
            ফ্রেম করা ছবি আপলোড, নাম, প্রিভিউ লিংক, ক্রম, দেখানো/লুকানো।
            কোন টেমপ্লেট ইম্পোর্ট হবে তা "টেমপ্লেট" ঘরে ঠিক হয়।
          </p>
          {demoMsg && <p className={demoMsg.includes('সেভ হয়েছে') || demoMsg.includes('আপলোড হয়েছে') ? 'ok' : 'error'}>{demoMsg}</p>}
          {demoList.map((t, i) => (
            <div key={t.key} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 0', borderTop: '1px solid #eee', flexWrap: 'wrap' }}>
              <img src={t.photoUrl} alt="" style={{ width: 64, height: 96, objectFit: 'cover', borderRadius: 8, border: '1px solid #e5e0f2' }} />
              <div style={{ flex: '1 1 320px', display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input value={t.name} aria-label="নাম" style={{ flex: '1 1 160px' }}
                    onChange={(e) => demoPatch(i, { name: e.target.value })} />
                  <select value={t.templateId} aria-label="টেমপ্লেট"
                    onChange={(e) => demoPatch(i, { templateId: e.target.value })}>
                    {(data.templateOptions || []).map((o) => (
                      <option key={o.id} value={o.id}>{o.name} ({o.id})</option>
                    ))}
                  </select>
                </div>
                <input value={t.previewUrl || ''} placeholder="প্রিভিউ লিংক (খালি রাখলে টেমপ্লেটের প্রিভিউ)"
                  onChange={(e) => demoPatch(i, { previewUrl: e.target.value })} />
                <input value={t.photoUrl || ''} placeholder="ছবির লিংক (URL)"
                  onChange={(e) => demoPatch(i, { photoUrl: e.target.value })} />
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <label className="btn secondary small" style={{ cursor: 'pointer' }}>
                    ছবি আপলোড
                    <input type="file" accept="image/*" style={{ display: 'none' }}
                      onChange={(e) => demoUpload(i, e.target.files?.[0])} />
                  </label>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 600 }}>
                    <input type="checkbox" style={{ width: 'auto' }} checked={t.visible !== false}
                      onChange={(e) => demoPatch(i, { visible: e.target.checked })} />
                    দেখান
                  </label>
                  <button type="button" className="btn secondary small" onClick={() => demoMove(i, -1)}>↑ উপরে</button>
                  <button type="button" className="btn secondary small" onClick={() => demoMove(i, 1)}>↓ নিচে</button>
                  <button type="button" className="btn danger small"
                    onClick={() => setDemoList((list) => list.filter((_, n) => n !== i))}>মুছুন</button>
                </div>
              </div>
            </div>
          ))}
          <p style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn secondary" onClick={demoAdd}>+ নতুন কার্ড যোগ করুন</button>
            <button type="button" className="btn" onClick={saveDemo}>ডেমো টেমপ্লেট সেভ করুন</button>
          </p>
        </div>
      )}

      {can('settings') && data.demoOrders && (
        <div className="card">
          <h3>ডেমো অর্ডার (প্রিভিউ পেজ থেকে)</h3>
          <p className="muted">
            টেমপ্লেট প্রিভিউতে অর্ডার করলে এখানে জমা হয় — আসল ইউজারের অর্ডারের
            সাথে মেশে না। ২৪ ঘণ্টা পর নিজে থেকে মুছে যায়।
          </p>
          {data.demoOrders.length === 0 && <p className="muted">কোনো ডেমো অর্ডার নেই।</p>}
          {data.demoOrders.length > 0 && (
            <table>
              <thead><tr><th>সময়</th><th>টেমপ্লেট</th><th>কাস্টমার</th><th>ফোন</th><th>মোট</th></tr></thead>
              <tbody>
                {data.demoOrders.map((o) => (
                  <tr key={o.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(o.createdAt).toLocaleString('bn-BD')}</td>
                    <td>{o.templateName || o.templateId}</td>
                    <td>{o.customerName}</td><td>{o.phone}</td><td>৳{o.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data.demoOrders.length > 0 && (
            <p><button type="button" className="btn danger small"
              onClick={async () => { await action({ action: 'clearDemoOrders' }); load(); }}>
              সব ডেমো অর্ডার মুছুন</button></p>
          )}
        </div>
      )}

      {can('deposits') && data.planPayments && (
        <div className="card">
          <h3>প্যাকেজ পেমেন্ট (অনুমোদন বাকি: {data.planPayments.filter((x) => x.status === 'pending').length})</h3>
          {data.planPayments.length === 0 && <p className="muted">কোনো প্যাকেজ পেমেন্ট নেই।</p>}
          {data.planPayments.length > 0 && (
            <table>
              <thead><tr><th>ইউজার</th><th>প্যাকেজ</th><th>মাধ্যম</th><th>TrxID</th><th>পরিমাণ</th><th>স্ট্যাটাস</th><th>অ্যাকশন</th></tr></thead>
              <tbody>
                {data.planPayments.map((x) => (
                  <tr key={x.id}>
                    <td>{x.userEmail}</td><td>{x.packageName}</td><td>{x.method}</td>
                    <td>{x.trxId}</td><td>৳{x.price}</td><td>{x.status}</td>
                    <td>
                      {x.status === 'pending' && (<>
                        <button className="btn small" onClick={async () => { await action({ action: 'approvePlanPayment', id: x.id }); load(); }}>অনুমোদন</button>{' '}
                        <button className="btn danger small" onClick={async () => { await action({ action: 'rejectPlanPayment', id: x.id }); load(); }}>বাতিল</button>
                      </>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {can('deposits') && (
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
      )}

      {can('domains') && (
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
      )}

      {(can('usersView') || can('users')) && (
        <div className="card">
          <h3>ইউজার তালিকা</h3>
          <table>
            <thead><tr><th>নাম / ইমেইল</th><th>স্ট্যাটাস</th><th>পেজ</th><th>মেয়াদ</th><th>ওয়ালেট</th>{can('users') && <th>অ্যাকশন</th>}</tr></thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}<br /><span className="muted">{u.email}</span></td>
                  <td>{u.suspended ? '⛔ সাসপেন্ডেড' : u.status}</td>
                  <td>{u.pageCount}</td>
                  <td>{new Date(u.paidThrough).toLocaleDateString('bn-BD')}</td>
                  <td>৳{u.walletBalance}</td>
                  {can('users') && (
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn secondary small" onClick={async () => { await action({ action: 'extendUser', userId: u.id }); load(); }}>+৩০ দিন</button>{' '}
                      <button className="btn secondary small" onClick={async () => { await action({ action: 'setSuspended', userId: u.id, suspended: !u.suspended }); load(); }}>
                        {u.suspended ? 'চালু করুন' : 'সাসপেন্ড'}
                      </button>{' '}
                      <button className="btn danger small" onClick={() => simulateExpiry(u.id)}>মেয়াদ শেষ টেস্ট</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {can('admins') && data.admins && (
        <div className="card">
          <h3>অ্যাডমিন টিম</h3>
          <p className="muted">
            টিমের প্রত্যেকে নিজের ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করবেন — মাস্টার পাসওয়ার্ড
            কারো সাথে শেয়ার করার দরকার নেই। কার কোন কাজের অনুমতি থাকবে, তা এখান থেকেই ঠিক হয়।
            "অ্যাডমিন টিম ম্যানেজমেন্ট" অনুমতিটি কোনো রোলেই থাকে না — শুধু মাস্টার নিজে, অথবা
            যাকে তিনি আলাদাভাবে ওই একটি অনুমতি দেবেন, তিনিই টিম বদলাতে পারবেন।
          </p>
          {adminMsg && <p className={adminMsg.includes('হয়েছে') || adminMsg.includes('রিসেট') ? 'ok' : 'error'}>{adminMsg}</p>}
          {data.admins.length === 0 && <p className="muted">এখনো কোনো টিম অ্যাডমিন নেই।</p>}
          {data.admins.length > 0 && (
            <table>
              <thead><tr><th>নাম / ইমেইল</th><th>রোল</th><th>অনুমতি</th><th>স্ট্যাটাস</th><th>শেষ লগইন</th><th>অ্যাকশন</th></tr></thead>
              <tbody>
                {data.admins.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name}<br /><span className="muted">{a.email}</span></td>
                    <td>
                      <select value={a.role} onChange={(e) => applyRole(a, e.target.value)}>
                        {Object.entries(data.adminMeta?.rolePresets || {}).map(([k, r]) => (
                          <option key={k} value={k}>{r.label}</option>
                        ))}
                      </select>
                    </td>
                    <td><span className="muted">{(a.permissions || []).map((p) => labels[p] || p).join(', ') || '—'}</span></td>
                    <td>{a.status === 'disabled' ? '⛔ নিষ্ক্রিয়' : '✅ সক্রিয়'}</td>
                    <td>{a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString('bn-BD') : '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn secondary small" onClick={() => toggleAdmin(a)}>
                        {a.status === 'disabled' ? 'সক্রিয় করুন' : 'নিষ্ক্রিয় করুন'}
                      </button>{' '}
                      <button className="btn secondary small" onClick={() => resetAdminPw(a)}>পাসওয়ার্ড রিসেট</button>{' '}
                      <button className="btn danger small" onClick={() => deleteAdminRow(a)}>মুছুন</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <h4>নতুন অ্যাডমিন যোগ করুন</h4>
          <form onSubmit={createAdmin}>
            <div className="grid cols3">
              <div>
                <label>নাম</label>
                <input required value={adminForm.name} onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })} />
              </div>
              <div>
                <label>ইমেইল</label>
                <input type="email" required value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} />
              </div>
              <div>
                <label>পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)</label>
                <input type="password" required minLength={8} value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} />
              </div>
              <div>
                <label>রোল</label>
                <select value={adminForm.role} onChange={(e) => setAdminForm({ ...adminForm, role: e.target.value })}>
                  {Object.entries(data.adminMeta?.rolePresets || {}).map(([k, r]) => (
                    <option key={k} value={k}>{r.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <label>অনুমতি (রোল বদলালে প্রিসেট অনুযায়ী বসে — হাতে বদলাতেও পারবেন)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px' }}>
              {Object.entries(labels).map(([k, label]) => (
                <label key={k} style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 500 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={adminForm.permissions.includes(k)}
                    onChange={(e) => setAdminForm({
                      ...adminForm,
                      permissions: e.target.checked
                        ? [...adminForm.permissions, k]
                        : adminForm.permissions.filter((p) => p !== k),
                    })} />
                  {label}
                </label>
              ))}
            </div>
            <p><button className="btn" type="submit">অ্যাডমিন তৈরি করুন</button></p>
          </form>
        </div>
      )}

      {can('admins') && data.activity && (
        <div className="card">
          <h3>অ্যাক্টিভিটি লগ (সাম্প্রতিক)</h3>
          {data.activity.length === 0 && <p className="muted">এখনো কোনো অ্যাক্টিভিটি রেকর্ড হয়নি।</p>}
          {data.activity.length > 0 && (
            <table>
              <thead><tr><th>সময়</th><th>কে</th><th>কাজ</th></tr></thead>
              <tbody>
                {data.activity.map((e) => (
                  <tr key={e.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(e.createdAt).toLocaleString('bn-BD')}</td>
                    <td>{e.actorKind === 'master' ? '👑 মাস্টার' : e.actorName}</td>
                    <td>{e.detail || e.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </main>
  );
}
