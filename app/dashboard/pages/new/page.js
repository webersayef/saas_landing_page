'use client';
// Phase 18 — new page flow with an explicit Save step (the owner
// could not find Save before: each template card used to create the
// page instantly on "instant-import").
//   ধাপ ১: পেজের টাইটেল   ধাপ ২: প্রোডাক্ট অ্যাটাচ (ঐচ্ছিক)
//   ধাপ ৩: টেমপ্লেট সিলেক্ট   ধাপ ৪: ✓ Save করুন → পেজ তৈরি → এডিটর
// Template cards only SELECT now; nothing is created until Save.
import { useEffect, useRef, useState } from 'react';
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

const STEPS = ['টাইটেল', 'প্রোডাক্ট', 'টেমপ্লেট', 'Save'];

export default function NewPagePage() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ title: '', slug: '', productId: '' });
  const [selectedId, setSelectedId] = useState(TEMPLATES[0]?.id || 'classic-sales');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const titleRef = useRef(null);

  useEffect(() => {
    (async () => {
      const pr = await api('/api/me/products');
      if (!pr.error) setProducts(pr.products || []);
    })();
  }, []);

  const selected = TEMPLATES.find((t) => t.id === selectedId) || TEMPLATES[0];
  const selectedProduct = products.find((p) => p.id === form.productId) || null;
  // Which step the owner is on, for the progress strip: title first,
  // then template is always pre-selected, so Save is reachable as
  // soon as a title exists.
  const currentStep = form.title.trim() ? 4 : 1;

  async function save() {
    setMsg('');
    setErrMsg('');
    if (!form.title.trim()) {
      setErrMsg('আগে পেজের টাইটেল লিখুন (ধাপ ১), তারপর Save করুন।');
      titleRef.current?.focus();
      titleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSaving(true);
    const data = await api('/api/me/pages', {
      method: 'POST',
      body: JSON.stringify({
        title: form.title.trim(),
        slug: form.slug.trim(),
        templateId: selected.id,
        productId: form.productId,
      }),
    });
    if (data.error || !data.page) {
      setSaving(false);
      // Phase 13: a failed create always shows the server's error.
      return setErrMsg(data.error || 'পেজ তৈরি করা যায়নি। আবার চেষ্টা করুন।');
    }
    setMsg(`Save হয়েছে! লাইভ লিংক: /s/${data.page.slug} — এডিটরে নিয়ে যাচ্ছি…`);
    // Land straight on the sections tab: drag/toggle/add/edit there.
    router.push(`/dashboard/pages/${data.page.id}/edit?tab=sections`);
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">নতুন ল্যান্ডিং পেজ</h1>
        <Link className="dash-btn alt" href="/dashboard/pages">← পেজের তালিকা</Link>
      </div>

      <ol className="flow-steps" aria-label="পেজ তৈরির ধাপ">
        {STEPS.map((label, i) => (
          <li key={label} className={`flow-step${i + 1 < currentStep ? ' done' : ''}${i + 1 === currentStep ? ' current' : ''}`}>
            <span className="flow-step-num">{i + 1 < currentStep ? '✓' : i + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      <div className="settings-group">
        <h2 className="section-title">ধাপ ১ — পেজের টাইটেল</h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="new-page-title">পেজের টাইটেল / শপের নাম *</label>
            <input id="new-page-title" ref={titleRef} value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="যেমন: আমার অর্গানিক শপ" />
          </div>
          <div className="field">
            <label htmlFor="new-page-slug">লিংকের নাম (স্লাগ) — খালি রাখলে টাইটেল থেকে তৈরি হবে</label>
            <input id="new-page-slug" value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="my-shop" />
          </div>
        </div>
      </div>

      <div className="settings-group">
        <h2 className="section-title">ধাপ ২ — প্রোডাক্ট অ্যাটাচ করুন (ঐচ্ছিক)</h2>
        <p className="settings-note">
          প্রোডাক্ট বাছলে টেমপ্লেটের দাম/ছবি ওই প্রোডাক্ট থেকেই বসবে। পরে
          এডিটর থেকেও প্রোডাক্ট যোগ/বদল করা যাবে।
        </p>
        <div className="field">
          <label htmlFor="new-page-product">প্রোডাক্ট</label>
          <select id="new-page-product" value={form.productId}
            onChange={(e) => setForm({ ...form, productId: e.target.value })}>
            <option value="">— প্রোডাক্ট ছাড়া (পরে যোগ করবো) —</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} (৳{p.price})</option>)}
          </select>
          {products.length === 0 && (
            <p className="settings-note">
              এখনো কোনো প্রোডাক্ট নেই — <Link href="/dashboard/products/new">আগে প্রোডাক্ট যোগ করুন</Link>,
              অথবা প্রোডাক্ট ছাড়াই পেজ Save করে পরে অ্যাটাচ করুন।
            </p>
          )}
        </div>
      </div>

      <div className="settings-group">
        <h2 className="section-title">ধাপ ৩ — টেমপ্লেট সিলেক্ট করুন</h2>
        <p className="settings-note">
          কার্ডে ক্লিক করলেই সিলেক্ট হবে (এখনই পেজ তৈরি হবে না)। তারপর নিচের
          বড় <b>Save</b> বাটনে পেজ তৈরি হবে।
        </p>
        <div className="tpl-pick-grid">
          {TEMPLATES.map((t) => (
            <div key={t.id} role="button" tabIndex={0} aria-pressed={selectedId === t.id}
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
                <span className={`tpl-select-state${selectedId === t.id ? ' on' : ''}`}>
                  {selectedId === t.id ? '✓ সিলেক্ট হয়েছে' : 'সিলেক্ট করুন'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {msg && <p className="save-ok">{msg}</p>}
      {errMsg && <p className="form-error">{errMsg}</p>}

      {/* ধাপ ৪ — explicit, sticky Save bar: visible on desktop and
          mobile without scrolling to hunt for it. */}
      <div className="editor-savebar">
        <span className="editor-savebar-note">
          <b>ধাপ ৪ — Save:</b>{' '}
          {form.title.trim() ? `“${form.title.trim()}”` : 'টাইটেল বাকি'}
          {' · '}{selectedProduct ? selectedProduct.name : 'প্রোডাক্ট ছাড়া'}
          {' · '}{selected.name}
        </span>
        <button type="button" className="cta-btn add-btn editor-save-btn"
          onClick={save} disabled={saving}>
          {saving ? <BusyText>Save হচ্ছে…</BusyText> : '✓ Save করুন — পেজ তৈরি করুন'}
        </button>
      </div>
    </>
  );
}
