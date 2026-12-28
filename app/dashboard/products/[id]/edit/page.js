'use client';
// Product edit wrapper: loads the tenant's products, finds this
// one (another tenant's product simply isn't in the list), and
// hands it to the shared ProductForm.
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import ProductForm from '../../ProductForm';
import { SkeletonForm } from '@/components/Skeleton';

async function api(path, opts) {
  // Phase 13: no-store so a just-saved product never comes back
  // stale from the browser HTTP cache.
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

export default function EditProductPage({ params }) {
  const { id } = use(params);
  const [product, setProduct] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const d = await api('/api/me/products');
      if (d.error) {
        setError(d.error);
        setProduct(null);
        return;
      }
      setProduct((d.products || []).find((p) => p.id === id) || null);
    })();
  }, [id]);

  if (product === undefined) return <SkeletonForm />;
  if (product === null) {
    return (
      <>
        <div className="page-head">
          <h1 className="page-title">প্রোডাক্ট পাওয়া যায়নি</h1>
        </div>
        {error
          ? <p className="form-error">{error}</p>
          : <p className="admin-empty">এই প্রোডাক্টটি নেই, অথবা এটি আপনার অ্যাকাউন্টের নয়।</p>}
        <Link href="/dashboard/products" className="dash-btn alt">← প্রোডাক্ট তালিকায় ফিরুন</Link>
      </>
    );
  }
  return (
    <>
      <div className="page-head">
        <h1 className="page-title">প্রোডাক্ট এডিট করুন</h1>
        <Link className="dash-btn alt" href="/dashboard/products/new">+ Add New Product</Link>
        <Link className="dash-btn alt" href="/dashboard/products">← প্রোডাক্ট তালিকা</Link>
      </div>
      <ProductForm initial={product} />
    </>
  );
}
