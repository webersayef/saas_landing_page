'use client';
// Full product add/edit form (Phase 9; Phase 52 WooCommerce-style
// two-column layout) — LEFT: title, short description (subtitle),
// long description, regular + sale price (live discount %), stock,
// status, sort, variant editor. RIGHT (small column): product
// image (images[0]), gallery images, category, brand — category/
// brand stored for the future e-commerce catalogue. Gallery:
// upload / media-library pick / URL, reorder, remove.
// `initial` null → create (POST); otherwise edit (PATCH), both via
// /api/me/products, validated again server-side.
// Dashboard parity: settings-group panels, field labels, demo
// gallery/variant classes. Phase 55: medium Publish button in a
// sticky top bar (+ same at form end), no full-width save bar.
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import MediaPicker from '@/components/MediaPicker';
import { discountPercent, productSlugify } from '@/lib/products';
import RichTextEditor from '@/components/RichTextEditor';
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
          slug: initial.slug || '',
          subtitle: initial.subtitle || '',
          description: initial.description || '',
          category: initial.category || '',
          brand: initial.brand || '',
          price: initial.price ?? '',
          regularPrice: initial.regularPrice ?? '',
          images: initial.images?.length ? initial.images : (initial.imageUrl ? [initial.imageUrl] : []),
          variants: initial.variants || [],
          stock: initial.stock ?? '',
          status: initial.status || 'active',
          sort: initial.sort || 0,
        }
      : {
          name: '', slug: '', subtitle: '', description: '', category: '', brand: '', price: '', regularPrice: '',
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

  /* ── Phase 53: product link (slug) ──
     Auto-fills from the title's English words while untouched;
     a Bangla-only title leaves it blank for a hand-typed English
     slug (never a huge encoded link). Once edited by hand, the
     title no longer overwrites it. Live availability check. */
  const [slugTouched, setSlugTouched] = useState(!!initial?.slug);
  const [slugState, setSlugState] = useState(null); // {slug, available, suggestions}
  function setName(e) {
    const name = e.target.value;
    setValues((prev) => ({
      ...prev,
      name,
      slug: slugTouched ? prev.slug : productSlugify(name),
    }));
    setError('');
  }
  function setSlug(e) {
    setSlugTouched(true);
    setValues((prev) => ({ ...prev, slug: e.target.value }));
    setError('');
  }
  useEffect(() => {
    const slug = productSlugify(values.slug);
    if (!slug) { setSlugState(null); return undefined; }
    const t = setTimeout(async () => {
      const q = new URLSearchParams({ slug });
      if (initial?.id) q.set('excludeId', initial.id);
      const data = await api(`/api/me/product-slug-check?${q}`);
      if (data && data.slug === slug) setSlugState(data);
    }, 450);
    return () => clearTimeout(t);
  }, [values.slug, initial?.id]);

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
  function makeMain(index) {
    if (index <= 0) return;
    const next = [...images];
    const [picked] = next.splice(index, 1);
    setImages([picked, ...next]);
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
      slug: productSlugify(values.slug),
      subtitle: values.subtitle,
      description: values.description,
      category: values.category,
      brand: values.brand,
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

  const publishLabel = saving
    ? <BusyText>{initial ? 'সেভ হচ্ছে…' : 'Publish হচ্ছে…'}</BusyText>
    : (initial ? 'Update করুন' : 'Publish করুন');

  return (
    <form onSubmit={handleSubmit}>
      {/* Phase 55: sticky Publish bar — medium button, always in
          reach at the top while scrolling the long form. */}
      <div className="pf-publish-bar">
        <span className="pf-publish-hint">
          {initial ? 'পরিবর্তন করে Update করুন' : 'সব তথ্য দিয়ে Publish করুন'}
        </span>
        {error && <span className="pf-publish-error" role="alert">{error}</span>}
        <button className="pf-publish-btn" type="submit" disabled={saving}>
          {publishLabel}
        </button>
      </div>
      <div className="pf-layout">
        {/* ── LEFT: main column ── */}
        <div className="pf-main">
          <div className="settings-group">
            <h2 className="section-title">মূল তথ্য</h2>
            <div className="field">
              <label>প্রোডাক্টের টাইটেল *</label>
              <input value={values.name} onChange={setName} required placeholder="যেমন: প্রিমিয়াম হানি নাট" />
              <div className="pf-slug-row">
                <span className="pf-slug-label">লিংক:</span>
                <span className="pf-slug-prefix">/product/</span>
                <input className="pf-slug-input" value={values.slug} onChange={setSlug}
                  placeholder="english-link" autoComplete="off" spellCheck={false}
                  aria-label="প্রোডাক্টের লিংক (slug)" />
              </div>
              {slugState && slugState.available && (
                <span className="chip chip-ok">✓ এই লিংকটা খালি আছে</span>
              )}
              {slugState && !slugState.available && slugState.reason === 'taken' && (
                <span className="pf-slug-taken">
                  এই লিংকটা অন্য প্রোডাক্টে ব্যবহার হয়েছে।
                  {slugState.suggestions?.map((sug) => (
                    <button key={sug} type="button" className="chip pf-slug-sug"
                      onClick={() => { setSlugTouched(true); setValues((prev) => ({ ...prev, slug: sug })); }}>
                      {sug}
                    </button>
                  ))}
                </span>
              )}
              {!productSlugify(values.slug) && (
                <span className="muted pf-slug-hint">টাইটেল বাংলায় হলে লিংকটা ইংরেজিতে নিজে লিখে দিন — যেমন: honey-nut</span>
              )}
            </div>
            <div className="field">
              <label>সংক্ষিপ্ত বিবরণ (Short Description)</label>
              <RichTextEditor value={values.subtitle} ariaLabel="সংক্ষিপ্ত বিবরণ"
                placeholder="যেমন: ১০০% খাঁটি ও প্রাকৃতিক"
                onChange={(html) => setValues((prev) => ({ ...prev, subtitle: html }))} />
            </div>
            <div className="field">
              <label>বিস্তারিত বিবরণ (Long Description)</label>
              <RichTextEditor tall value={values.description} ariaLabel="বিস্তারিত বিবরণ"
                placeholder="প্রোডাক্টের বিস্তারিত বিবরণ লিখুন…"
                onChange={(html) => setValues((prev) => ({ ...prev, description: html }))} />
            </div>
          </div>

          <div className="settings-group">
            <h2 className="section-title">দাম</h2>
            <div className="form-grid">
              <div className="field">
                <label>রেগুলার দাম (৳)</label>
                <input type="number" min="0" step="1" value={values.regularPrice} onChange={set('regularPrice')} placeholder="যেমন: 650" />
              </div>
              <div className="field">
                <label>অফার / সেল দাম (৳) *</label>
                <input type="number" min="0" step="1" value={values.price} onChange={set('price')} required placeholder="যেমন: 499" />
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
              <label>অবস্থা</label>
              <select value={values.status} onChange={set('status')}>
                <option value="active">সক্রিয় (পেজে দেখা যাবে)</option>
                <option value="hidden">লুকানো (পেজে দেখা যাবে না)</option>
              </select>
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
        </div>

        {/* ── RIGHT: small column ── */}
        <div className="pf-side">
          <div className="settings-group">
            <h2 className="section-title">প্রোডাক্টের ছবি</h2>
            {images[0] ? (
              <>
                <img className="pf-main-img" src={images[0]} alt="" />
                <div className="pf-img-actions">
                  <button type="button" className="edit-btn" disabled={uploading}
                    onClick={() => fileRef.current && fileRef.current.click()}>ছবি বদলান / যোগ করুন</button>
                  <button type="button" className="danger-btn"
                    onClick={() => setImages(images.slice(1))}>সরান</button>
                </div>
              </>
            ) : (
              <button type="button" className="pf-img-empty" disabled={uploading}
                onClick={() => fileRef.current && fileRef.current.click()}>
                {uploading ? <BusyText>আপলোড হচ্ছে…</BusyText> : '+ প্রোডাক্টের ছবি যোগ করুন'}
              </button>
            )}
          </div>

          <div className="settings-group">
            <h2 className="section-title">গ্যালারি ছবি</h2>
            {images.length > 1 ? (
              <div className="pf-gallery">
                {images.slice(1).map((url, i) => {
                  const index = i + 1;
                  return (
                    <div key={`${url}-${index}`} className="pf-thumb">
                      <img src={url} alt="" />
                      <div className="pf-thumb-actions">
                        <button type="button" title="মূল ছবি করুন" onClick={() => makeMain(index)}>★</button>
                        <button type="button" title="আগে" disabled={index === 1} onClick={() => moveImage(index, -1)}>←</button>
                        <button type="button" title="পরে" disabled={index === images.length - 1} onClick={() => moveImage(index, 1)}>→</button>
                        <button type="button" title="সরান" onClick={() => setImages(images.filter((_, j) => j !== index))}>✕</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted">গ্যালারিতে আর কোনো ছবি নেই।</p>
            )}
            <p className="settings-note">সর্বোচ্চ ১২টি ছবি। ★ চাপলে সেটাই মূল ছবি হবে।</p>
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
            <h2 className="section-title">ক্যাটাগরি</h2>
            <div className="field">
              <input value={values.category} onChange={set('category')} placeholder="যেমন: ইলেকট্রনিক্স" />
            </div>
          </div>

          <div className="settings-group">
            <h2 className="section-title">ব্র্যান্ড</h2>
            <div className="field">
              <input value={values.brand} onChange={set('brand')} placeholder="যেমন: Oraimo" />
            </div>
          </div>
        </div>
      </div>

      {/* Same medium Publish button at the end of the form,
          right-aligned — never a full-width bar. */}
      <div className="pf-publish-foot">
        <button className="pf-publish-btn" type="submit" disabled={saving}>
          {publishLabel}
        </button>
      </div>

      <MediaPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={addImages} />
    </form>
  );
}
