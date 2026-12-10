'use client';
// Full product add/edit form (Phase 9) — mirrors the demo's
// ProductForm structure: basic fields (title, subtitle, offer +
// regular price with a live discount %, description, stock,
// status, sort), a gallery manager (upload / media-library pick /
// URL, reorder, remove — the FIRST image is the main image) and a
// variant editor (groups of options with price_delta + SKU).
// `initial` null → create (POST); otherwise edit (PATCH), both via
// /api/me/products, validated again server-side.
// Dashboard parity: settings-group panels, field labels, demo
// gallery/variant classes, full-width cta-btn settings-save.
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import MediaPicker from '@/components/MediaPicker';
import { discountPercent } from '@/lib/products';
import { BusyText } from '@/components/Skeleton';

async function api(path, opts) {
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

export default function ProductForm({ initial }) {
  const router = useRouter();
  const [values, setValues] = useState(
    initial
      ? {
          name: initial.name || '',
          subtitle: initial.subtitle || '',
          description: initial.description || '',
          price: initial.price ?? '',
          regularPrice: initial.regularPrice ?? '',
          images: initial.images?.length ? initial.images : (initial.imageUrl ? [initial.imageUrl] : []),
          variants: initial.variants || [],
          stock: initial.stock ?? '',
          status: initial.status || 'active',
          sort: initial.sort || 0,
        }
      : {
          name: '', subtitle: '', description: '', price: '', regularPrice: '',
          images: [], variants: [], stock: '', status: 'active', sort: 0,
        }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const fileRef = useRef(null);

  const images = values.images || [];
  const discount = discountPercent({ price: Number(values.price) || 0, regularPrice: Number(values.regularPrice) || 0 });

  const set = (field) => (e) => {
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    setError('');
  };

  /* ── gallery ── */
  function setImages(next) {
    setValues((prev) => ({ ...prev, images: next }));
  }
  function addImages(urls) {
    const fresh = urls.filter((u) => u && !images.includes(u));
    if (fresh.length) setImages([...images, ...fresh].slice(0, 12));
  }
  function moveImage(index, dir) {
    const next = [...images];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);
  }
  async function handleFile(e) {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    setError('');
    try {
      const urls = [];
      for (const file of files) {
        const form = new FormData();
        form.append('file', file);
        // eslint-disable-next-line no-await-in-loop
        const res = await fetch('/api/me/upload', { method: 'POST', body: form });
        // eslint-disable-next-line no-await-in-loop
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok || !data.url) throw new Error(data.error || 'আপলোড করা যায়নি।');
        urls.push(data.url);
      }
      addImages(urls);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  /* ── variants ── */
  const variants = values.variants || [];
  const setVariants = (next) => setValues((prev) => ({ ...prev, variants: next }));
  function addGroup() {
    setVariants([...variants, { name: '', options: [{ label: '', price_delta: 0, sku: '' }] }]);
  }
  function setGroupName(gi, name) {
    setVariants(variants.map((g, i) => (i === gi ? { ...g, name } : g)));
  }
  function addOption(gi) {
    setVariants(variants.map((g, i) => (i === gi
      ? { ...g, options: [...g.options, { label: '', price_delta: 0, sku: '' }] }
      : g)));
  }
  function removeOption(gi, oi) {
    setVariants(variants.map((g, i) => (i === gi
      ? { ...g, options: g.options.filter((_, j) => j !== oi) }
      : g)));
  }
  function setOption(gi, oi, field, value) {
    setVariants(variants.map((g, i) => (i === gi
      ? { ...g, options: g.options.map((o, j) => (j === oi ? { ...o, [field]: value } : o)) }
      : g)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    // Trim + drop empty variant rows before saving (demo behaviour).
    const cleanVariants = variants
      .map((g) => ({
        name: String(g.name || '').trim(),
        options: (g.options || [])
          .filter((o) => String(o.label || '').trim())
          .map((o) => ({
            label: String(o.label).trim(),
            price_delta: Number(o.price_delta) || 0,
            sku: String(o.sku || ''),
          })),
      }))
      .filter((g) => g.name && g.options.length);
    setSaving(true);
    setError('');
    const payload = {
      ...(initial ? { id: initial.id } : {}),
      name: values.name,
      subtitle: values.subtitle,
      description: values.description,
      price: Number(values.price),
      regularPrice: Number(values.regularPrice || 0),
      images,
      variants: cleanVariants,
      stock: values.stock === '' ? null : Number(values.stock),
      status: values.status,
      sort: Number(values.sort || 0),
    };
    const data = await api('/api/me/products', {
      method: initial ? 'PATCH' : 'POST',
      body: JSON.stringify(payload),
    });
    if (data.product) {
      router.push('/dashboard/products');
      router.refresh();
    } else {
      setError(data.error || 'সেভ করা যায়নি।');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="settings-group">
        <h2 className="section-title">মূল তথ্য</h2>
        <div className="field">
          <label>প্রোডাক্টের টাইটেল *</label>
          <input value={values.name} onChange={set('name')} required placeholder="যেমন: প্রিমিয়াম হানি নাট" />
        </div>
        <div className="field">
          <label>সাবটাইটেল</label>
          <input value={values.subtitle} onChange={set('subtitle')} placeholder="যেমন: ১০০% খাঁটি ও প্রাকৃতিক" />
        </div>
        <div className="form-grid">
          <div className="field">
            <label>অফার দাম (৳) *</label>
            <input type="number" min="0" step="1" value={values.price} onChange={set('price')} required />
          </div>
          <div className="field">
            <label>রেগুলার দাম (৳)</label>
            <input type="number" min="0" step="1" value={values.regularPrice} onChange={set('regularPrice')} />
            {discount > 0 && <span className="chip chip-ok">ছাড়: {discount}%</span>}
          </div>
          <div className="field">
            <label>স্টক (খালি = অসীম)</label>
            <input type="number" min="0" step="1" value={values.stock} onChange={set('stock')} placeholder="যেমন: 50" />
          </div>
          <div className="field">
            <label>সাজানোর ক্রম</label>
            <input type="number" step="1" value={values.sort} onChange={set('sort')} />
          </div>
        </div>
        <div className="field">
          <label>বিবরণ</label>
          <textarea rows={4} value={values.description} onChange={set('description')}
            placeholder="প্রোডাক্টের বিস্তারিত বিবরণ লিখুন…" />
        </div>
        <div className="field">
          <label>অবস্থা</label>
          <select value={values.status} onChange={set('status')}>
            <option value="active">সক্রিয় (পেজে দেখা যাবে)</option>
            <option value="hidden">লুকানো (পেজে দেখা যাবে না)</option>
          </select>
        </div>
      </div>

      <div className="settings-group">
        <h2 className="section-title">ছবির গ্যালারি</h2>
        <p className="settings-note">প্রথম ছবিটিই মূল ছবি হিসেবে দেখা যাবে। সর্বোচ্চ ১২টি ছবি।</p>
        {images.length ? (
          <div className="gallery-list">
            {images.map((url, i) => (
              <div key={`${url}-${i}`} className="gallery-item">
                <img className="thumb-preview" src={url} alt="" />
                <span className="gallery-url" title={url}>{url}</span>
                {i === 0 && <span className="chip chip-ok">মূল ছবি</span>}
                <button type="button" className="edit-btn" disabled={i === 0} onClick={() => moveImage(i, -1)}>↑ আগে</button>
                <button type="button" className="edit-btn" disabled={i === images.length - 1} onClick={() => moveImage(i, 1)}>↓ পরে</button>
                <button type="button" className="danger-btn" onClick={() => setImages(images.filter((_, j) => j !== i))}>সরান</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">এখনো কোনো ছবি যোগ হয়নি।</p>
        )}
        <div className="upload-row">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif"
            multiple hidden onChange={handleFile} />
          <button type="button" className="dash-btn alt" disabled={uploading}
            onClick={() => fileRef.current && fileRef.current.click()}>
            {uploading ? <BusyText>আপলোড হচ্ছে…</BusyText> : 'ছবি আপলোড করুন'}
          </button>
          <button type="button" className="dash-btn alt" onClick={() => setPickerOpen(true)}>
            মিডিয়া থেকে বাছুন
          </button>
        </div>
        <div className="gallery-url-row">
          <input value={urlDraft} onChange={(e) => setUrlDraft(e.target.value)} placeholder="ছবির লিংক (URL)…" />
          <button type="button" className="dash-btn alt"
            onClick={() => { if (urlDraft.trim()) { addImages([urlDraft.trim()]); setUrlDraft(''); } }}>
            লিংক যোগ করুন
          </button>
        </div>
      </div>

      <div className="settings-group">
        <h2 className="section-title">ভ্যারিয়েশন (সাইজ / রঙ ইত্যাদি)</h2>
        <p className="settings-note">
          প্রতি অপশনে দামের পার্থক্য (price delta) দিতে পারেন — যেমন বড় সাইজে +১০০ টাকা। খালি রাখলে মূল দামই থাকবে।
        </p>
        {variants.map((g, gi) => (
          <div key={gi} className="variant-editor-group">
            <div className="variant-editor-head">
              <input value={g.name} placeholder="গ্রুপের নাম (যেমন: সাইজ)"
                onChange={(e) => setGroupName(gi, e.target.value)} />
              <button type="button" className="danger-btn"
                onClick={() => setVariants(variants.filter((_, i) => i !== gi))}>গ্রুপ মুছুন</button>
            </div>
            {g.options.map((o, oi) => (
              <div key={oi} className="variant-option">
                <input value={o.label} placeholder="অপশন (যেমন: L)"
                  onChange={(e) => setOption(gi, oi, 'label', e.target.value)} />
                <input type="number" step="1" value={o.price_delta} placeholder="দামের পার্থক্য (৳)"
                  onChange={(e) => setOption(gi, oi, 'price_delta', e.target.value)} />
                <input value={o.sku} placeholder="SKU (ঐচ্ছিক)"
                  onChange={(e) => setOption(gi, oi, 'sku', e.target.value)} />
                <button type="button" className="danger-btn" disabled={g.options.length <= 1}
                  onClick={() => removeOption(gi, oi)}>✕</button>
              </div>
            ))}
            <button type="button" className="edit-btn" onClick={() => addOption(gi)}>+ অপশন যোগ করুন</button>
          </div>
        ))}
        <button type="button" className="dash-btn alt" onClick={addGroup} disabled={variants.length >= 5}>
          + ভ্যারিয়েশন গ্রুপ যোগ করুন
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}
      <button className="cta-btn settings-save" type="submit" disabled={saving}>
        {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : (initial ? 'পরিবর্তন সেভ করুন' : 'প্রোডাক্ট যোগ করুন')}
      </button>

      <MediaPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={addImages} />
    </form>
  );
}
