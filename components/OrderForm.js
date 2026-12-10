'use client';
import { useEffect, useRef, useState } from 'react';
import { isValidBdPhone, normalizeBdPhone } from '@/lib/order-protection';

export default function OrderForm({ slug, buttonText, capture }) {
  const [form, setForm] = useState({ customerName: '', phone: '', address: '', quantity: 1 });
  const [state, setState] = useState('');
  const [popup, setPopup] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Live phone feedback (Phase 6A, from the demo's CheckoutForm):
  // as the customer types, show whether the number looks valid.
  const phoneState = !form.phone
    ? ''
    : isValidBdPhone(normalizeBdPhone(form.phone)) ? 'ok' : 'bad';

  /* ── Incomplete-order capture (Phase 6B, ported from the demo's
     CheckoutForm; fully inert when the tenant has the module off).
     While the visitor fills the form, the partial data is saved to
     /api/public/incomplete after the configured debounce delay, and
     once more via sendBeacon on pagehide — fire-and-forget, so the
     form NEVER waits on capture. ── */
  const captureEnabled = !!(capture && capture.enabled);
  const captureDelaySeconds = Math.max(1, Number(capture?.delaySeconds) || 30);
  const sessionRef = useRef('');
  const completedRef = useRef(false);
  const lastSentRef = useRef('');
  const capturePayloadRef = useRef(null);

  // Mint / restore the capture session id once on mount.
  useEffect(() => {
    if (!captureEnabled) return;
    try {
      let sid = window.localStorage.getItem('ioc_session_id');
      if (!sid) {
        sid =
          'sess-' +
          Date.now().toString(36) +
          '-' +
          Math.random().toString(36).slice(2, 10);
        window.localStorage.setItem('ioc_session_id', sid);
      }
      sessionRef.current = sid;
      completedRef.current =
        window.localStorage.getItem('ioc_completed_session') === sid;
    } catch {
      // storage unavailable — capture silently stays off
    }
  }, [captureEnabled]);

  // Debounced lead save after the configured delay.
  useEffect(() => {
    if (!captureEnabled) return undefined;
    if (!sessionRef.current || completedRef.current) return undefined;
    const name = form.customerName.trim();
    const phone = normalizeBdPhone(form.phone);
    if (name.length < 2 || !isValidBdPhone(phone)) {
      capturePayloadRef.current = null;
      return undefined;
    }
    const payload = {
      slug,
      sessionId: sessionRef.current,
      name,
      phone,
      address: form.address.trim(),
      quantity: Math.max(1, Number(form.quantity) || 1),
    };
    capturePayloadRef.current = payload;
    const timer = setTimeout(
      () => {
        const json = JSON.stringify(payload);
        if (json === lastSentRef.current) return;
        lastSentRef.current = json;
        fetch('/api/public/incomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: json,
        }).catch(() => {});
      },
      captureDelaySeconds * 1000
    );
    return () => clearTimeout(timer);
  }, [captureEnabled, captureDelaySeconds, slug, form]);

  // Last-chance save when the page is hidden / closed.
  useEffect(() => {
    if (!captureEnabled) return undefined;
    function onPageHide() {
      const payload = capturePayloadRef.current;
      if (!payload || completedRef.current) return;
      const json = JSON.stringify(payload);
      if (json === lastSentRef.current) return;
      try {
        if (
          navigator.sendBeacon(
            '/api/public/incomplete',
            new Blob([json], { type: 'application/json' })
          )
        ) {
          lastSentRef.current = json;
        }
      } catch {
        // beacon unsupported — the debounced save already ran
      }
    }
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [captureEnabled]);

  async function submit(e) {
    e.preventDefault();
    setState('পাঠানো হচ্ছে…');
    setPopup(null);
    const res = await fetch('/api/public/order', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug, ...form, quantity: Number(form.quantity),
        // Lets the server convert this session's captured lead
        // (Phase 6B two-layer conversion, layer 1).
        sessionId: sessionRef.current || undefined,
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      // A completed order closes this capture session for good.
      if (sessionRef.current) {
        completedRef.current = true;
        try {
          window.localStorage.setItem('ioc_completed_session', sessionRef.current);
        } catch { /* storage unavailable — server-side phone match still converts */ }
      }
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
