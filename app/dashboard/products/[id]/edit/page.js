'use client';
// Product edit wrapper: loads the tenant's products, finds this
// one (another tenant's product simply isn't in the list), and
// hands it to the shared ProductForm.
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import ProductForm from '../../ProductForm';

async function api(path, opts) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json();
}

export default function EditProductPage({ params }) {
  const { id } = use(params);
  const [product, setProduct] = useState(undefined);

  useEffect(() => {
    (async () => {
      const d = await api('/api/me/products');
      setProduct((d.products || []).find((p) => p.id === id) || null);
    })();
  }, [id]);

  if (product === undefined) return <p className="muted">লোড হচ্ছে…</p>;
  if (product === null) {
    return (
      <>
        <h1>প্রোডাক্ট পাওয়া যায়নি</h1>
        <p className="muted">এই প্রোডাক্টটি নেই, অথবা এটি আপনার অ্যাকাউন্টের নয়।</p>
        <Link href="/dashboard/products" className="btn secondary">← প্রোডাক্ট তালিকায় ফিরুন</Link>
      </>
    );
  }
  return (
    <>
      <p style={{ marginTop: 0 }}><Link href="/dashboard/products">← প্রোডাক্ট তালিকা</Link></p>
      <h1 style={{ marginTop: 4 }}>প্রোডাক্ট এডিট করুন</h1>
      <ProductForm initial={product} />
    </>
  );
}
