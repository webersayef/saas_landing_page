'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TEMPLATES } from '@/lib/templates';

async function api(path, opts) {
  // Phase 13: cache:'no-store' — the post-mutation refetch must never
  // be answered from the browser HTTP cache (deleted/created items
  // otherwise look unchanged until a manual reload).
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

export default function PagesPage() {
  const [pages, setPages] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ title: '', slug: '', templateId: 'classic-sales', productId: '' });
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  async function load() {
    const p = await api('/api/me/pages');
    const pr = await api('/api/me/products');
    if (p.error) setErrMsg(p.error);
    else setPages(p.pages || []);
    if (!pr.error) setProducts(pr.products || []);
  }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    setMsg('');
    setErrMsg('');
    const data = await api('/api/me/pages', { method: 'POST', body: JSON.stringify(form) });
    // Phase 13: a failed create used to fail in total silence (no
    // message at all) — the server's error is now always shown.
    if (data.error) return setErrMsg(data.error);
    if (data.page) {
      setMsg(`পেজ তৈরি হয়েছে! লাইভ লিংক: /s/${data.page.slug}`);
      setForm({ title: '', slug: '', templateId: 'classic-sales', productId: '' });
      load();
    }
  }
  async function rename(page) {
    const title = prompt('নতুন টাইটেল', page.title);
    if (!title) return;
    await api('/api/me/pages', { method: 'PATCH', body: JSON.stringify({ id: page.id, title }) });
    load();
  }
  async function remove(page) {
    if (!confirm(`"${page.title}" পেজটি মুছে ফেলবেন?`)) return;
    setErrMsg('');
    const data = await api('/api/me/pages', { method: 'DELETE', body: JSON.stringify({ id: page.id }) });
    if (data.error) return setErrMsg(data.error);
    // Optimistic local removal + authoritative refetch — the item
    // leaves the screen immediately, reload or not.
    setPages((prev) => prev.filter((x) => x.id !== page.id));
    load();
  }

  return (
    <>
      <h1>আমার ল্যান্ডিং পেজ</h1>
      <div className="card">
        <h3>১ ক্লিকে নতুন পেজ তৈরি করুন</h3>
        <form onSubmit={create}>
          <label>পেজের টাইটেল / শপের নাম</label>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="যেমন: আমার অর্গানিক শপ" />
          <label>লিংকের নাম (স্লাগ) — খালি রাখলে টাইটেল থেকে তৈরি হবে</label>
          <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="my-shop" />
          <label>টেমপ্লেট — প্রিভিউ দেখে বেছে নিন (পরে এডিটরে সব সেকশন বদলানো যাবে)</label>
          <div className="tpl-pick-grid">
            {TEMPLATES.map((t) => (
              <div key={t.id} role="button" tabIndex={0}
                className={`tpl-pick${form.templateId === t.id ? ' selected' : ''}`}
                onClick={() => setForm({ ...form, templateId: t.id })}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setForm({ ...form, templateId: t.id }); } }}>
                <div className="tpl-pick-preview">
                  <iframe src={`/preview/${t.id}`} title={`${t.name} প্রিভিউ`} loading="lazy" tabIndex={-1} />
                </div>
                <div className="tpl-pick-body">
                  <b>{t.name}</b>
                  {t.isNew && <span className="chip chip-ok">নতুন</span>}
                  <p>{t.description}</p>
                </div>
              </div>
            ))}
          </div>
          <label>প্রোডাক্ট</label>
          <select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
            <option value="">— প্রোডাক্ট ছাড়া —</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} (৳{p.price})</option>)}
          </select>
          <p><button className="btn" type="submit">পেজ তৈরি করুন</button></p>
          {msg && <p className="ok">{msg}</p>}
          {errMsg && <p className="error">{errMsg}</p>}
        </form>
      </div>
      {pages.map((p) => (
        <div className="card" key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <b>{p.title}</b><br />
            <a href={`/s/${p.slug}`} target="_blank" rel="noreferrer">/s/{p.slug}</a>
            <span className="muted"> — {p.sections.length}টি সেকশন</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Link className="btn small" href={`/dashboard/pages/${p.id}/edit`}>এডিট করুন</Link>
            <button className="btn secondary small" onClick={() => rename(p)}>টাইটেল বদলান</button>
            <button className="btn danger small" onClick={() => remove(p)}>মুছুন</button>
          </div>
        </div>
      ))}
      {pages.length === 0 && <p className="muted">এখনো কোনো পেজ তৈরি হয়নি।</p>}
    </>
  );
}
