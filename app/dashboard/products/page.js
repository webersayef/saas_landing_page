'use client';
// Product list (Phase 9 + dashboard parity): stat strip, zebra
// table with thumb/title/subtitle, WP-style row actions (Edit ·
// Quick Edit · Duplicate · Delete), inline Quick Edit via partial
// PATCH, duplicate via POST copy, optimistic delete with rollback.
// All mutations update state in place and surface a message —
// no silent refetch, no reload.
import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { discountPercent } from '@/lib/products';
import { stripRichText } from '@/lib/rich-text';
import { SkeletonList, BusyText } from '@/components/Skeleton';

async function api(path, opts) {
  // Phase 13: never serve the post-mutation refetch from the
  // browser HTTP cache (see app/dashboard/pages/page.js).
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [query, setQuery] = useState('');
  const [qeId, setQeId] = useState(null);
  const [qe, setQe] = useState(null);
  const [busyId, setBusyId] = useState(null);

  async function load() {
    const d = await api('/api/me/products');
    if (d.error) setErrMsg(d.error);
    else setProducts(d.products || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  function flash(ok, err) {
    setOkMsg(ok || '');
    setErrMsg(err || '');
  }

  /* ── Quick Edit ── */
  function openQuickEdit(p) {
    if (qeId === p.id) { setQeId(null); setQe(null); return; }
    setQeId(p.id);
    setQe({
      name: p.name || '',
      price: p.price ?? '',
      regularPrice: p.regularPrice ?? '',
      stock: p.stock ?? '',
      status: p.status || 'active',
    });
  }

  async function saveQuickEdit(p) {
    const name = String(qe.name || '').trim();
    const price = Number(qe.price);
    if (!name) return flash('', 'প্রোডাক্টের নাম দিন।');
    if (!Number.isFinite(price) || price < 0) return flash('', 'সঠিক অফার দাম দিন।');
    const patch = {
      id: p.id,
      name,
      price,
      regularPrice: Number(qe.regularPrice || 0),
      stock: qe.stock === '' ? null : Number(qe.stock),
      status: qe.status,
    };
    setBusyId(p.id);
    const data = await api('/api/me/products', { method: 'PATCH', body: JSON.stringify(patch) });
    setBusyId(null);
    if (data.error || !data.product) {
      return flash('', data.error || 'কুইক এডিট সেভ করা যায়নি।');
    }
    setProducts((prev) => prev.map((x) => (x.id === p.id ? data.product : x)));
    setQeId(null);
    setQe(null);
    flash(`"${data.product.name}" আপডেট হয়েছে।`);
  }

  /* ── Duplicate ── */
  async function duplicate(p) {
    const { id, userId, createdAt, slug, ...copy } = p; // Phase 53: copy gets its own auto slug
    setBusyId(p.id);
    const data = await api('/api/me/products', {
      method: 'POST',
      body: JSON.stringify({ ...copy, name: `${p.name} (কপি)` }),
    });
    setBusyId(null);
    if (data.error || !data.product) {
      return flash('', data.error || 'ডুপ্লিকেট করা যায়নি।');
    }
    setProducts((prev) => {
      const i = prev.findIndex((x) => x.id === p.id);
      const next = [...prev];
      next.splice(i < 0 ? next.length : i + 1, 0, data.product);
      return next;
    });
    flash(`"${data.product.name}" তৈরি হয়েছে।`);
  }

  /* ── Delete (optimistic, rollback on error) ── */
  async function remove(p) {
    if (!confirm(`"${p.name}" মুছে ফেলবেন?`)) return;
    const snapshot = products;
    setProducts((prev) => prev.filter((x) => x.id !== p.id));
    if (qeId === p.id) { setQeId(null); setQe(null); }
    const data = await api('/api/me/products', { method: 'DELETE', body: JSON.stringify({ id: p.id }) });
    if (data.error) {
      setProducts(snapshot);
      return flash('', data.error);
    }
    flash(`"${p.name}" মুছে ফেলা হয়েছে।`);
  }

  const total = products.length;
  const active = products.filter((p) => p.status !== 'hidden').length;
  const hidden = total - active;
  const outOfStock = products.filter((p) => p.stock === 0).length;

  const q = query.trim().toLowerCase();
  const visible = q
    ? products.filter((p) => `${p.name || ''} ${stripRichText(p.subtitle)}`.toLowerCase().includes(q))
    : products;

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">প্রোডাক্ট</h1>
        <Link className="main-add-btn" href="/dashboard/products/new"><span aria-hidden="true">+</span> নতুন প্রোডাক্ট</Link>
      </div>

      <div className="admin-stats">
        <div className="admin-stat"><b>{total}</b><span>মোট প্রোডাক্ট</span></div>
        <div className="admin-stat"><b>{active}</b><span>সক্রিয়</span></div>
        <div className="admin-stat"><b>{hidden}</b><span>লুকানো</span></div>
        <div className={'admin-stat' + (outOfStock > 0 ? ' warn' : '')}><b>{outOfStock}</b><span>স্টক শেষ</span></div>
      </div>

      {okMsg && <p className="save-ok">{okMsg}</p>}
      {errMsg && <p className="form-error">{errMsg}</p>}

      {total > 0 && (
        <div className="field">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="নাম বা সাবটাইটেল দিয়ে খুঁজুন…"
            aria-label="প্রোডাক্ট খুঁজুন"
          />
        </div>
      )}

      {loading ? (
        <SkeletonList />
      ) : total === 0 ? (
        <p className="admin-empty">
          এখনো কোনো প্রোডাক্ট যোগ হয়নি। &quot;নতুন প্রোডাক্ট&quot; বাটনে ক্লিক করে প্রথম প্রোডাক্টটি যোগ করুন।
        </p>
      ) : visible.length === 0 ? (
        <p className="admin-empty">খোঁজার সাথে মিলে এমন কোনো প্রোডাক্ট পাওয়া যায়নি।</p>
      ) : (
        <div className="table-wrap">
          <table className="prod-table zebra-table">
            <thead>
              <tr>
                <th>প্রোডাক্ট</th>
                <th>দাম</th>
                <th>স্টক</th>
                <th>অবস্থা</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const discount = discountPercent(p);
                const thumb = (p.images && p.images[0]) || p.imageUrl || '';
                const busy = busyId === p.id;
                const hasVariants = Array.isArray(p.variants) && p.variants.length > 0;
                const hasGallery = Array.isArray(p.images) && p.images.length > 1;
                return (
                  <Fragment key={p.id}>
                    <tr>
                      <td>
                        <div className="prod-cell">
                          {thumb
                            ? <img className="prod-thumb" src={thumb} alt="" loading="lazy" />
                            : <span className="prod-thumb" aria-hidden="true" />}
                          <div>
                            <b>{p.name}</b>
                            {stripRichText(p.subtitle) && <div className="muted">{stripRichText(p.subtitle)}</div>}
                            {(hasVariants || hasGallery) && (
                              <div className="muted">
                                {hasVariants && <>{p.variants.length}টি ভ্যারিয়েশন গ্রুপ</>}
                                {hasVariants && hasGallery && ' · '}
                                {hasGallery && <>{p.images.length}টি ছবি</>}
                              </div>
                            )}
                            <div>
                              <Link className="prod-action-link" href={`/dashboard/products/${p.id}/edit`}>এডিট</Link>
                              <span className="prod-sep">·</span>
                              <button type="button" className="prod-action-link" disabled={busy}
                                onClick={() => openQuickEdit(p)}>কুইক এডিট</button>
                              <span className="prod-sep">·</span>
                              <button type="button" className="prod-action-link" disabled={busy}
                                onClick={() => duplicate(p)}>{busy ? 'অপেক্ষা করুন…' : 'ডুপ্লিকেট'}</button>
                              <span className="prod-sep">·</span>
                              <button type="button" className="prod-action-link prod-trash" disabled={busy}
                                onClick={() => remove(p)}>মুছুন</button>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <b>৳{p.price}</b>
                        {p.regularPrice > p.price && (
                          <>
                            {' '}<s className="prod-was">৳{p.regularPrice}</s>{' '}
                            <span className="chip chip-ok">-{discount}%</span>
                          </>
                        )}
                      </td>
                      <td>
                        {p.stock === null || p.stock === undefined
                          ? 'অসীম'
                          : (p.stock === 0 ? 'শেষ' : p.stock)}
                      </td>
                      <td>
                        {p.status === 'hidden'
                          ? <span className="active-badge off">লুকানো</span>
                          : <span className="active-badge on">সক্রিয়</span>}
                      </td>
                    </tr>
                    {qeId === p.id && qe && (
                      <tr className="p10-qe">
                        <td colSpan={4}>
                          <div className="form-grid">
                            <div className="field">
                              <label>প্রোডাক্টের নাম *</label>
                              <input value={qe.name} required
                                onChange={(e) => setQe({ ...qe, name: e.target.value })} />
                            </div>
                            <div className="field">
                              <label>অফার দাম (৳) *</label>
                              <input type="number" min="0" step="1" value={qe.price} required
                                onChange={(e) => setQe({ ...qe, price: e.target.value })} />
                            </div>
                            <div className="field">
                              <label>রেগুলার দাম (৳)</label>
                              <input type="number" min="0" step="1" value={qe.regularPrice}
                                onChange={(e) => setQe({ ...qe, regularPrice: e.target.value })} />
                            </div>
                            <div className="field">
                              <label>স্টক (খালি = অসীম)</label>
                              <input type="number" min="0" step="1" value={qe.stock}
                                onChange={(e) => setQe({ ...qe, stock: e.target.value })} />
                            </div>
                            <div className="field">
                              <label>অবস্থা</label>
                              <select value={qe.status}
                                onChange={(e) => setQe({ ...qe, status: e.target.value })}>
                                <option value="active">সক্রিয়</option>
                                <option value="hidden">লুকানো</option>
                              </select>
                            </div>
                          </div>
                          <div className="upload-row">
                            <button type="button" className="cta-btn add-btn" disabled={busy}
                              onClick={() => saveQuickEdit(p)}>
                              {busy ? <BusyText>সেভ হচ্ছে…</BusyText> : 'সেভ করুন'}
                            </button>
                            <button type="button" className="dash-btn alt" disabled={busy}
                              onClick={() => { setQeId(null); setQe(null); }}>
                              বাতিল
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
