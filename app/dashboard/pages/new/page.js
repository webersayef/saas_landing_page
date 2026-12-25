'use client';
// Phase 18 — new page flow with an explicit Save step (the owner
// could not find Save before: each template card used to create the
// page instantly on "instant-import").
//   ধাপ ১: পেজের টাইটেল   ধাপ ২: প্রোডাক্ট অ্যাটাচ (ঐচ্ছিক)
//   ধাপ ৩: টেমপ্লেট সিলেক্ট   ধাপ ৪: ✓ Save করুন → পেজ তৈরি → এডিটর
// Template cards only SELECT now; nothing is created until Save.
//
// Phase 20 — owner: template preview images did not show (empty
// lavender boxes + alt text in his capture; the files return 200,
// the lazy-loaded <img> never fired). Thumbnails now load EAGERLY
// in a fixed aspect-ratio frame, fade in, and an onError fallback
// (brand-gradient panel with the template name) means a card can
// never look broken. The whole flow is reorganised for a
// non-technical Bangla user: numbered step cards, big template
// cards with an unmistakable selected state, live link preview.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TEMPLATES } from '@/lib/templates';
import { previewSlug, suggestEnglishSlug, isAsciiSlug, subdomainHost } from '@/lib/page-links';
import { BusyText } from '@/components/Skeleton';
import SlugCheck from '@/components/SlugCheck';

async function api(path, opts) {
  // Phase 13: cache:'no-store' — mutations and their reads must never
  // be answered from the browser HTTP cache.
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

const STEPS = ['টাইটেল', 'প্রোডাক্ট', 'টেমপ্লেট', 'Save'];

// Phase 21: slug preview/suggestion helpers live in lib/page-links
// (display only — the server stays the source of truth).

// One numbered step card: gradient number circle (✓ when done),
// Baloo heading, optional plain-language hint.
function StepCard({ num, title, hint, done, children }) {
  return (
    <section className={`settings-group step-card${done ? ' step-done' : ''}`}>
      <header className="step-head">
        <span className="step-num" aria-hidden="true">{done ? '✓' : num}</span>
        <div>
          <h2 className="step-title">ধাপ {num} — {title}</h2>
          {hint && <p className="settings-note">{hint}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

// Template screenshot with a never-broken guarantee: eager load,
// fade-in, and a gradient name panel if the image ever fails.
function TemplateThumb({ template }) {
  const [state, setState] = useState('loading'); // loading | ok | error
  return (
    <div className="tpl-thumb">
      {state !== 'error' ? (
        <img
          src={template.photoUrl || `/api/img/template-thumbs/${template.id}.jpg?v=4`}
          alt={`${template.name} টেমপ্লেটের স্ক্রিনশট`}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className={state === 'ok' ? 'tpl-img is-loaded' : 'tpl-img'}
          ref={(el) => { if (el && el.complete && el.naturalWidth > 0 && state === 'loading') setState('ok'); }}
          onLoad={() => setState('ok')}
          onError={() => setState('error')}
        />
      ) : (
        <div className="tpl-thumb-fallback" aria-hidden="true">
          <span className="tpl-fallback-mark">F</span>
          <b>{template.name}</b>
          <span>প্রিভিউ বাটনে পুরো পেজটি দেখুন</span>
        </div>
      )}
      {template.isNew && <span className="tpl-new-badge">নতুন</span>}
    </div>
  );
}

export default function NewPagePage() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ title: '', slug: '', productId: '' });
  const pickerTemplates = TEMPLATES.filter((t) => !t.hiddenFromPicker);
  // Phase 40: cards come from the owner's Super Admin demo list
  // (photo/name/preview/order/visibility); fallback = the six.
  const [demoCards, setDemoCards] = useState(null);
  useEffect(() => {
    fetch('/api/public/demo-templates').then((r) => r.json())
      .then((d) => { if (d.demoTemplates?.length) setDemoCards(d.demoTemplates); })
      .catch(() => {});
  }, []);
  const cards = demoCards || pickerTemplates.map((t) => ({
    key: t.id, templateId: t.id, name: t.name, isNew: t.isNew,
    photoUrl: `/api/img/template-thumbs/${t.id}.jpg?v=4`,
    previewHref: `/preview/${t.id}`,
  }));
  const [selectedId, setSelectedId] = useState(pickerTemplates[0]?.id || 'tpl-honey');
  const [slugState, setSlugState] = useState(null);
  const [myTemplates, setMyTemplates] = useState([]);
  const [myTemplateId, setMyTemplateId] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [planState, setPlanState] = useState('loading'); // loading|ok|none
  const [errMsg, setErrMsg] = useState('');
  const titleRef = useRef(null);

  useEffect(() => {
    (async () => {
      const pr = await api('/api/me/products');
      if (!pr.error) setProducts(pr.products || []);
      const w = await api('/api/me/wallet');
      setPlanState(w.plan ? 'ok' : 'none');
      const mt = await api('/api/me/my-templates');
      if (!mt.error) setMyTemplates(mt.templates || []);
    })();
  }, []);

  const selected = pickerTemplates.find((t) => t.id === selectedId) || pickerTemplates[0];
  const selectedProduct = products.find((p) => p.id === form.productId) || null;
  const hasTitle = !!form.title.trim();
  // Which step the owner is on, for the progress strip: title first,
  // then template is always pre-selected, so Save is reachable as
  // soon as a title exists.
  const currentStep = hasTitle ? 4 : 1;
  // Phase 21: live subdomain preview + English-slug guidance. A
  // Bangla slug works but renders as ugly punycode (xn--…) in the
  // browser, so steer the owner to an English link name up front.
  const previewedSlug = previewSlug(form.title, form.slug);
  const slugIsAscii = isAsciiSlug(previewedSlug);
  const suggestion = suggestEnglishSlug(form.title);

  async function save() {
    setMsg('');
    setErrMsg('');
    if (!hasTitle) {
      setErrMsg('আগে পেজের টাইটেল লিখুন (ধাপ ১), তারপর Save করুন।');
      titleRef.current?.focus();
      titleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (slugState && !slugState.available) {
      setErrMsg('লিংকের নামটি ফাঁকা নেই — সাজেশন থেকে একটি বাছুন বা অন্য নাম দিন।');
      return;
    }
    setSaving(true);
    const data = await api('/api/me/pages', {
      method: 'POST',
      body: JSON.stringify({
        title: form.title.trim(),
        slug: previewedSlug,
        templateId: selected.id,
        myTemplateId: myTemplateId || undefined,
        productId: form.productId,
      }),
    });
    if (data.error || !data.page) {
      setSaving(false);
      // Phase 13: a failed create always shows the server's error.
      if (data.code === 'NO_PLAN') setPlanState('none');
      return setErrMsg(data.error || 'পেজ তৈরি করা যায়নি। আবার চেষ্টা করুন।');
    }
    setMsg(`Save হয়েছে! আপনার লিংক: ${subdomainHost(data.page.slug)} — এডিটরে নিয়ে যাচ্ছি…`);
    // Land straight on the sections tab: drag/toggle/add/edit there.
    router.push(`/dashboard/pages/${data.page.id}/edit`);
  }

  if (planState === 'none') {
    return (
      <section className="pkg-prompt" role="alert">
        <div>
          <h2>আপনার প্লান বেছে নিন</h2>
          <p>ল্যান্ডিং পেজ তৈরি করতে আগে একটি প্যাকেজ নিতে হবে। প্যাকেজ বেছে পেমেন্ট করলেই ড্যাশবোর্ডের সব সুবিধা চালু হয়ে যাবে।</p>
        </div>
        <Link className="cta-btn" href="/dashboard/wallet#packages">প্যাকেজ দেখুন</Link>
      </section>
    );
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">নতুন ল্যান্ডিং পেজ</h1>
        <Link className="dash-btn alt" href="/dashboard/pages">← পেজের তালিকা</Link>
      </div>
      <p className="settings-note newpage-intro">
        মাত্র ৪টি সহজ ধাপ — টাইটেল লিখুন, চাইলে প্রোডাক্ট বাছুন, পছন্দের
        টেমপ্লেটে ক্লিক করুন, শেষে বড় <b>Save</b> বাটন চাপুন। পেজ তৈরি হয়ে
        এডিটরে খুলে যাবে, সেখান থেকে সব বদলাতে পারবেন।
      </p>

      <ol className="flow-steps" aria-label="পেজ তৈরির ধাপ">
        {STEPS.map((label, i) => (
          <li key={label} className={`flow-step${i + 1 < currentStep ? ' done' : ''}${i + 1 === currentStep ? ' current' : ''}`}>
            <span className="flow-step-num">{i + 1 < currentStep ? '✓' : i + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      <StepCard num={1} title="পেজের টাইটেল" done={hasTitle}
        hint="কাস্টমার পেজে এই নামটাই দেখবে — আপনার শপ বা প্রোডাক্টের নাম লিখুন।">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="new-page-title">পেজের টাইটেল / শপের নাম *</label>
            <input id="new-page-title" ref={titleRef} value={form.title}
              className="step-title-input"
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="যেমন: আমার অর্গানিক শপ" />
          </div>
          <div className="field">
            <label htmlFor="new-page-slug">লিংকের নাম — ইংরেজিতে লিখুন (যেমন: hijab)</label>
            <input id="new-page-slug" value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="hijab" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <SlugCheck slug={previewedSlug}
              onPick={(s) => setForm({ ...form, slug: s })}
              onState={setSlugState} />
            {suggestion && form.slug.trim() !== suggestion && (
              <button type="button" className="slug-suggest-btn"
                onClick={() => setForm({ ...form, slug: suggestion })}>
                সাজেশন বসান: <b>{suggestion}</b>
              </button>
            )}
          </div>
        </div>
        <p className={`slug-preview${slugIsAscii ? ' slug-ok' : ' slug-bad'}`}>
          <svg className="inline-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg> আপনার ফ্রি সাবডোমেইন লিংক হবে:{' '}
          <b>{subdomainHost(previewedSlug)}</b>
          {slugIsAscii
            ? ''
            : ' — সতর্কতা: লিংকের নাম বাংলায় হলে ব্রাউজারে সাবডোমেইন কুৎসিত (xn--…) দেখাবে। উপরে ইংরেজিতে লিখুন, যেমন hijab — তাহলে hijab.funnelbd.com-এর মতো সুন্দর লিংক পাবেন।'}
        </p>
      </StepCard>

      <StepCard num={2} title="প্রোডাক্ট অ্যাটাচ করুন (ঐচ্ছিক)" done={!!selectedProduct}
        hint="প্রোডাক্ট বাছলে টেমপ্লেটের দাম ও ছবি ওই প্রোডাক্ট থেকেই বসবে। না বাছলেও চলবে — পরে এডিটর থেকে যোগ করা যাবে।">
        {products.length > 0 ? (
          <div className="field">
            <label htmlFor="new-page-product">প্রোডাক্ট বাছুন</label>
            <select id="new-page-product" value={form.productId}
              onChange={(e) => setForm({ ...form, productId: e.target.value })}>
              <option value="">— প্রোডাক্ট ছাড়া (পরে যোগ করবো) —</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} (৳{p.price})</option>)}
            </select>
            {selectedProduct && (
              <p className="picked-chip">
                ✓ <b>{selectedProduct.name}</b> — ৳{selectedProduct.price} এই পেজে বিক্রি হবে
              </p>
            )}
          </div>
        ) : (
          <div className="step-empty">
            <p>এখনো কোনো প্রোডাক্ট যোগ করা হয়নি।</p>
            <Link className="dash-btn alt" href="/dashboard/products/new">＋ আগে প্রোডাক্ট যোগ করুন</Link>
            <p className="settings-note">অথবা প্রোডাক্ট ছাড়াই পেজ Save করে পরে অ্যাটাচ করুন — কোনো সমস্যা নেই।</p>
          </div>
        )}
      </StepCard>

      <StepCard num={3} title="টেমপ্লেট সিলেক্ট করুন" done
        hint="পছন্দের ডিজাইনের কার্ডে ক্লিক করুন। পুরো পেজটা আগে দেখতে চাইলে ‘প্রিভিউ দেখুন’ বাটনে চাপুন — নতুন ট্যাবে খুলবে।">
        {myTemplates.length > 0 && (
          <div className="my-tpl-box">
            <h3>আমার টেমপ্লেট</h3>
            <div className="my-tpl-list">
              {myTemplates.map((t) => (
                <span key={t.id} className={`my-tpl-chip${myTemplateId === t.id ? ' on' : ''}`}>
                  <button type="button" aria-pressed={myTemplateId === t.id}
                    onClick={() => setMyTemplateId(myTemplateId === t.id ? '' : t.id)}>
                    {myTemplateId === t.id ? '✓ ' : ''}{t.name} ({t.sectionCount} সেকশন)
                  </button>
                  <button type="button" aria-label="টেমপ্লেট মুছুন"
                    onClick={async () => {
                      await api('/api/me/my-templates', { method: 'DELETE', body: JSON.stringify({ id: t.id }) });
                      setMyTemplates((prev) => prev.filter((x) => x.id !== t.id));
                      if (myTemplateId === t.id) setMyTemplateId('');
                    }}>✕</button>
                </span>
              ))}
            </div>
            {myTemplateId && <p className="settings-note">আমার টেমপ্লেট সিলেক্ট করা — নিচের ডিজাইন কার্ডের বদলে এটাই ব্যবহার হবে।</p>}
          </div>
        )}
        <div className="tpl-grid" role="group" aria-label="টেমপ্লেট বাছুন">
          {cards.map((t) => {
            const isSel = selectedId === t.templateId;
            return (
              <article key={t.key}
                className={`tpl-card${isSel ? ' selected' : ''}`}
                onClick={() => { setSelectedId(t.templateId); setMyTemplateId(''); }}>
                <div className="tpl-thumb-wrap">
                  <TemplateThumb template={{ ...t, id: t.templateId }} />
                  {isSel && <span className="tpl-check" aria-hidden="true">✓</span>}
                </div>
                <div className="tpl-body">
                  <h3>{t.name}</h3>
                  <a className="tpl-preview-btn" href={t.previewHref || `/preview/${t.templateId}`}
                    target="_blank" rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}>
                    <svg className="inline-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg> প্রিভিউ দেখুন
                  </a>
                </div>
                <button type="button" aria-pressed={isSel}
                  className={`tpl-select-btn${isSel ? ' on' : ''}`}
                  onClick={(e) => { e.stopPropagation(); setSelectedId(t.templateId); }}>
                  {isSel ? '✓ সিলেক্ট হয়েছে' : 'এই টেমপ্লেটটি সিলেক্ট করুন'}
                </button>
              </article>
            );
          })}
        </div>
      </StepCard>

      {msg && <p className="save-ok">{msg}</p>}
      {errMsg && <p className="form-error">{errMsg}</p>}

      {/* ধাপ ৪ — explicit, sticky Save bar: visible on desktop and
          mobile without scrolling to hunt for it. */}
      <div className="editor-savebar newpage-savebar">
        <span className="editor-savebar-note">
          <b>ধাপ ৪ — Save:</b>{' '}
          {hasTitle ? `“${form.title.trim()}”` : 'টাইটেল বাকি আছে'}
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
