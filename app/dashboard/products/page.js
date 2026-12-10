'use client';
// Product list (Phase 9): thumbnail, offer + regular price with
// the discount %, stock and status at a glance; add/edit go to
// the full ProductForm pages (the old prompt-based edit is gone).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { discountPercent } from '@/lib/products';

async function api(path, opts) {
  // Phase 13: never serve the post-mutation refetch from the
  // browser HTTP cache (see app/dashboard/pages/page.js).
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [errMsg, setErrMsg] = useState('');

  async function load() {
    const d = await api('/api/me/products');
    if (d.error) return setErrMsg(d.error);
    setProducts(d.products || []);
  }
  useEffect(() => { load(); }, []);

  async function remove(p) {
    if (!confirm(`"${p.name}" মুছে ফেলবেন?`)) return;
    setErrMsg('');
    const data = await api('/api/me/products', { method: 'DELETE', body: JSON.stringify({ id: p.id }) });
    if (data.error) return setErrMsg(data.error);
    setProducts((prev) => prev.filter((x) => x.id !== p.id));
    load();
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h1 style={{ marginRight: 'auto' }}>প্রোডাক্ট</h1>
        <Link className="btn" href="/dashboard/products/new">＋ নতুন প্রোডাক্ট</Link>
      </div>
      {errMsg && <p className="error">{errMsg}</p>}
      {products.map((p) => {
        const discount = discountPercent(p);
        const thumb = (p.images && p.images[0]) || p.imageUrl || '';
        return (
          <div className="card" key={p.id} style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            {thumb
              ? <img src={thumb} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 10 }} />
              : <div style={{ width: 64, height: 64, borderRadius: 10, background: '#ede9fe', display: 'grid', placeItems: 'center', fontSize: 24 }}>🛍️</div>}
            <div style={{ flex: 1, minWidth: 200 }}>
              <b>{p.name}</b>
              {p.status === 'hidden' && <span className="chip chip-warn">লুকানো</span>}
              {p.subtitle && <div className="muted">{p.subtitle}</div>}
              <div>
                <b>৳{p.price}</b>
                {p.regularPrice > p.price && (
                  <> <s className="muted">৳{p.regularPrice}</s> <span className="chip chip-ok">-{discount}%</span></>
                )}
                <span className="muted">
                  {' '}· স্টক: {p.stock === null || p.stock === undefined ? 'অসীম' : (p.stock === 0 ? 'শেষ' : p.stock)}
                  {Array.isArray(p.variants) && p.variants.length > 0 && <> · {p.variants.length}টি ভ্যারিয়েশন গ্রুপ</>}
                  {Array.isArray(p.images) && p.images.length > 1 && <> · {p.images.length}টি ছবি</>}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Link className="btn secondary small" href={`/dashboard/products/${p.id}/edit`}>এডিট</Link>
              <button className="btn danger small" onClick={() => remove(p)}>মুছুন</button>
            </div>
          </div>
        );
      })}
      {products.length === 0 && (
        <p className="muted">এখনো কোনো প্রোডাক্ট যোগ হয়নি। "নতুন প্রোডাক্ট" বাটনে ক্লিক করে প্রথম প্রোডাক্টটি যোগ করুন।</p>
      )}
    </>
  );
}
