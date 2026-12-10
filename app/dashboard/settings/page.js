'use client';
import { useEffect, useState } from 'react';
import { getProtectionSettings } from '@/lib/order-protection';

export default function SettingsPage() {
  const [form, setForm] = useState(null);
  const [courierSet, setCourierSet] = useState({});
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/me/settings').then((r) => r.json()).then((d) => {
      if (d.user) {
        setForm({
          shopName: d.user.shopName || '',
          pixelId: d.user.pixelId || '',
          courier: d.user.courier || {},
          protection: getProtectionSettings(d.user),
        });
        setCourierSet(d.user.courierSet || {});
      }
    });
  }, []);

  async function save(e) {
    e.preventDefault();
    const res = await fetch('/api/me/settings', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shopName: form.shopName,
        pixelId: form.pixelId,
        courier: form.courier,
        modules: { protection: form.protection },
      }),
    });
    setMsg(res.ok ? 'সেভ হয়েছে।' : 'সেভ হয়নি, আবার চেষ্টা করুন।');
  }

  if (!form) return <p>লোড হচ্ছে…</p>;
  const c = form.courier || {};
  const setC = (k) => (e) => setForm({ ...form, courier: { ...c, [k]: e.target.value } });
  const pr = form.protection;
  const setP = (k, v) => setForm({ ...form, protection: { ...pr, [k]: v } });
  const secretPh = (k) => (courierSet[k] ? '•••••• সেট করা আছে — বদলাতে নতুন মান লিখুন' : '');

  return (
    <>
      <h1>সেটিংস</h1>
      <form onSubmit={save}>
        <div className="card">
          <h3>সাধারণ</h3>
          <label>শপের নাম</label>
          <input value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} />
          <label>ফেসবুক পিক্সেল আইডি</label>
          <input value={form.pixelId} onChange={(e) => setForm({ ...form, pixelId: e.target.value })} placeholder="যেমন: 123456789012345" />
          <p className="muted">পিক্সেল আইডি বসালে আপনার সব পেজে অটো যুক্ত হয়ে যাবে।</p>
        </div>
        <div className="card">
          <h3>কুরিয়ার</h3>
          <label>Steadfast API Key</label>
          <input value={c.steadfastApiKey || ''} onChange={setC('steadfastApiKey')} placeholder={secretPh('steadfastApiKey')} autoComplete="off" />
          <label>Steadfast Secret Key</label>
          <input value={c.steadfastSecret || ''} onChange={setC('steadfastSecret')} placeholder={secretPh('steadfastSecret')} autoComplete="off" />
          <label>Pathao Client ID</label>
          <input value={c.pathaoClientId || ''} onChange={setC('pathaoClientId')} placeholder={secretPh('pathaoClientId')} autoComplete="off" />
          <label>Pathao Secret</label>
          <input value={c.pathaoSecret || ''} onChange={setC('pathaoSecret')} placeholder={secretPh('pathaoSecret')} autoComplete="off" />
          <label>Pathao Store ID</label>
          <input value={c.pathaoStoreId || ''} onChange={setC('pathaoStoreId')} placeholder="যেমন: 12345" />
          <label>Pathao ডিফল্ট সিটি আইডি</label>
          <input value={c.pathaoDefaultCityId || ''} onChange={setC('pathaoDefaultCityId')} placeholder="যেমন: 1 (ঢাকা)" />
          <label>Pathao ডিফল্ট জোন আইডি</label>
          <input value={c.pathaoDefaultZoneId || ''} onChange={setC('pathaoDefaultZoneId')} />
          <label>Pathao ডিফল্ট এরিয়া আইডি</label>
          <input value={c.pathaoDefaultAreaId || ''} onChange={setC('pathaoDefaultAreaId')} />
          <p className="muted">সিটি/জোন/এরিয়া আইডি Pathao মার্চেন্ট প্যানেল থেকে পাবেন — প্রতিটি অর্ডার এই ডিফল্ট লোকেশনে পাঠানো হবে।</p>
          <label>কুরিয়ার নোট</label>
          <textarea value={c.note || ''} onChange={setC('note')} rows={2} />
        </div>
        <div className="card">
          <h3>অর্ডার প্রোটেকশন (ফেক অর্ডার ব্লকার)</h3>
          <label>
            <input type="checkbox" checked={!!pr.enabled} onChange={(e) => setP('enabled', e.target.checked)} style={{ width: 'auto', marginRight: 8 }} />
            প্রোটেকশন চালু রাখুন
          </label>
          <label>
            <input type="checkbox" checked={!!pr.numberValidation} onChange={(e) => setP('numberValidation', e.target.checked)} style={{ width: 'auto', marginRight: 8 }} />
            ভুল মোবাইল নম্বরের অর্ডার আটকান
          </label>
          <label>
            <input type="checkbox" checked={!!pr.cooldownEnabled} onChange={(e) => setP('cooldownEnabled', e.target.checked)} style={{ width: 'auto', marginRight: 8 }} />
            একই নম্বর থেকে বারবার অর্ডার আটকান (কুলডাউন)
          </label>
          <label>কুলডাউন সময় (ঘণ্টা)</label>
          <input type="number" min="1" max="72" value={pr.cooldownHours}
            onChange={(e) => setP('cooldownHours', e.target.value)} />
          <label>সাপোর্ট ফোন (পপআপে কল/WhatsApp বাটনে যাবে)</label>
          <input value={pr.supportPhone} onChange={(e) => setP('supportPhone', e.target.value)} placeholder="01XXXXXXXXX" />
          <label>পপআপ বার্তা (খালি রাখলে ডিফল্ট বার্তা দেখাবে)</label>
          <textarea value={pr.popupMessage} onChange={(e) => setP('popupMessage', e.target.value)} rows={2} />
          <label>ব্লক করা IP (প্রতি লাইনে একটি — এই IP থেকে অর্ডার আসবে না)</label>
          <textarea value={pr.blockedIps} onChange={(e) => setP('blockedIps', e.target.value)} rows={2} />
          <label>সন্দেহজনক ফোন নম্বর (প্রতি লাইনে একটি — অর্ডার লিস্টে Verify চিহ্ন দেখাবে, অর্ডার আটকাবে না)</label>
          <textarea value={pr.blockedPhones} onChange={(e) => setP('blockedPhones', e.target.value)} rows={2} />
        </div>
        {msg && <p className="ok">{msg}</p>}
        <button className="btn" type="submit">সেভ করুন</button>
      </form>
    </>
  );
}
