'use client';
import { useState } from 'react';
import { isValidBdPhone, normalizeBdPhone } from '@/lib/order-protection';

export default function OrderForm({ slug, buttonText }) {
  const [form, setForm] = useState({ customerName: '', phone: '', address: '', quantity: 1 });
  const [state, setState] = useState('');
  const [popup, setPopup] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Live phone feedback (Phase 6A, from the demo's CheckoutForm):
  // as the customer types, show whether the number looks valid.
  const phoneState = !form.phone
    ? ''
    : isValidBdPhone(normalizeBdPhone(form.phone)) ? 'ok' : 'bad';

  async function submit(e) {
    e.preventDefault();
    setState('পাঠানো হচ্ছে…');
    setPopup(null);
    const res = await fetch('/api/public/order', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, ...form, quantity: Number(form.quantity) }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      setState('✅ ধন্যবাদ! আপনার অর্ডারটি পেয়েছি। শীঘ্রই কল করে কনফার্ম করা হবে।');
      setForm({ customerName: '', phone: '', address: '', quantity: 1 });
    } else if (d.errorCode === 'COOLDOWN' || d.errorCode === 'BLOCKED_IP') {
      // Order Protection rejection → popup with Call/WhatsApp buttons
      // (demo payload shape: errorCode + message + supportPhone).
      setState('');
      setPopup({ message: d.error || 'অর্ডার করা যায়নি।', supportPhone: d.supportPhone || '' });
    } else {
      setState(d.error || 'অর্ডার করা যায়নি, আবার চেষ্টা করুন।');
    }
  }

  const waNumber = popup?.supportPhone
    ? normalizeBdPhone(popup.supportPhone).replace(/^0/, '880')
    : '';

  return (
    <form onSubmit={submit} className="card">
      <label>আপনার নাম</label>
      <input value={form.customerName} onChange={set('customerName')} required />
      <label>মোবাইল নম্বর</label>
      <input value={form.phone} onChange={set('phone')} required placeholder="01XXXXXXXXX" />
      {phoneState === 'ok' && <p className="ok" style={{ margin: '4px 0 0' }}>✓ সঠিক নম্বর</p>}
      {phoneState === 'bad' && (
        <p style={{ margin: '4px 0 0', color: '#b91c1c', fontWeight: 600 }}>
          ✗ সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01 দিয়ে শুরু)
        </p>
      )}
      <label>সম্পূর্ণ ঠিকানা</label>
      <textarea value={form.address} onChange={set('address')} required rows={2} style={{ width: '100%' }} />
      <label>পরিমাণ</label>
      <input type="number" min="1" value={form.quantity} onChange={set('quantity')} />
      <p><button className="big-order-btn" type="submit">{buttonText || 'অর্ডার কনফার্ম করুন'}</button></p>
      {state && <p style={{ fontWeight: 600 }}>{state}</p>}
      {popup && (
        <div className="protection-popup" role="alert">
          <p style={{ margin: '0 0 10px', fontWeight: 600 }}>{popup.message}</p>
          {popup.supportPhone && (
            <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: 0 }}>
              <a className="btn" href={`tel:${popup.supportPhone}`}>📞 কল করুন: {popup.supportPhone}</a>
              <a className="btn" href={`https://wa.me/${waNumber}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>
            </p>
          )}
        </div>
      )}
    </form>
  );
}
