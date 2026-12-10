'use client';
// New page: title/slug/product form + template picker as SCREENSHOT
// boxes (public/template-thumbs/<id>.png — no iframes here). Each
// card's "ইম্পোর্ট করুন" immediately creates the page from that
// template using the current form values, then opens the editor;
// "প্রিভিউ দেখুন" opens the full live preview in a new tab.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TEMPLATES } from '@/lib/templates';
import { BusyText } from '@/components/Skeleton';

async function api(path, opts) {
  // Phase 13: cache:'no-store' — mutations and their reads must never
  // be answered from the browser HTTP cache.
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

export default function NewPagePage() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ title: '', slug: '', productId: '' });
  const [selectedId, setSelectedId] = useState(TEMPLATES[0]?.id || 'classic-sales');
  const [busyId, setBusyId] = useState('');
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    (async () => {
      const pr = await api('/api/me/products');
      if (!pr.error) setProducts(pr.products || []);
    })();
  }, []);

  // Import = create from this template right now. Title falls back to
  // the template name so import always works even with an empty form
  // (the API would otherwise use the shop name); slug/product come
  // from the form as-is — an empty slug is derived server-side and a
  // taken slug is made unique there too.
  async function importTemplate(t) {
    setSelectedId(t.id);
    setBusyId(t.id);
    setMsg('');
    setErrMsg('');
    const data = await api('/api/me/pages', {
      method: 'POST',
      body: JSON.stringify({
        title: form.title.trim() || t.name,
        slug: form.slug.trim(),
        templateId: t.id,
        productId: form.productId,
      }),
    });
    if (data.error || !data.page) {
      setBusyId('');
      // Phase 13: a failed create always shows the server's error.
      return setErrMsg(data.error || 'পেজ তৈরি করা যায়নি। আবার চেষ্টা করুন।');
    }
    setMsg(`পেজ তৈরি হয়েছে! লাইভ লিংক: /s/${data.page.slug} — এডিটরে নিয়ে যাচ্ছি…`);
    router.push(`/dashboard/pages/${data.page.id}/edit`);
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">নতুন ল্যান্ডিং পেজ</h1>
        <Link className="dash-btn alt" href="/dashboard/pages">← পেজের তালিকা</Link>
      </div>

      <div className="settings-group">
        <h2 className="section-title">পেজের তথ্য</h2>
        <p className="settings-note">
          টাইটেল, লিংকের নাম আর প্রোডাক্ট বসিয়ে নিচের যেকোনো টেমপ্লেটে
          &quot;ইম্পোর্ট করুন&quot; চাপলেই পেজ তৈরি হয়ে এডিটর খুলবে। সবই পরে
          এডিটরে বদলানো যাবে।
        </p>
        <div className="form-grid">
          <div className="field">
            <label>পেজের টাইটেল / শপের নাম</label>
            <input value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="যেমন: আমার অর্গানিক শপ" />
          </div>
          <div className="field">
            <label>লিংকের নাম (স্লাগ) — খালি রাখলে টাইটেল থেকে তৈরি হবে</label>
            <input value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="my-shop" />
          </div>
          <div className="field">
            <label>প্রোডাক্ট</label>
            <select value={form.productId}
              onChange={(e) => setForm({ ...form, productId: e.target.value })}>
              <option value="">— প্রোডাক্ট ছাড়া —</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} (৳{p.price})</option>)}
            </select>
          </div>
        </div>
        {msg && <p className="save-ok">{msg}</p>}
        {errMsg && <p className="form-error">{errMsg}</p>}
      </div>

      <h2 className="section-title">টেমপ্লেট বেছে ইম্পোর্ট করুন</h2>
      <div className="tpl-pick-grid">
        {TEMPLATES.map((t) => (
          <div key={t.id} role="button" tabIndex={0}
            className={`tpl-pick${selectedId === t.id ? ' selected' : ''}`}
            onClick={() => setSelectedId(t.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(t.id); }
            }}>
            <div className="tpl-pick-thumb">
              <img src={`/template-thumbs/${t.id}.png`} alt={`${t.name} টেমপ্লেটের স্ক্রিনশট`} loading="lazy" />
            </div>
            <div className="tpl-pick-body">
              <b>{t.name}</b>
              {t.isNew && <span className="chip chip-ok">নতুন</span>}
              <p>{t.description}</p>
            </div>
            <div className="tpl-pick-actions">
              <a className="dash-btn alt" href={`/preview/${t.id}`} target="_blank" rel="noreferrer"
                onClick={(e) => e.stopPropagation()}>
                প্রিভিউ দেখুন
              </a>
              <button type="button" className="cta-btn add-btn" disabled={!!busyId}
                onClick={(e) => { e.stopPropagation(); importTemplate(t); }}>
                {busyId === t.id ? <BusyText>ইম্পোর্ট হচ্ছে…</BusyText> : 'ইম্পোর্ট করুন'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
