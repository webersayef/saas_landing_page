'use client';
// Media library (Phase 9) — the tenant's own uploads in a grid:
// upload (multiple), copy URL, delete. The same library feeds the
// picker modal used by the product form and the page editor.
import { useEffect, useRef, useState } from 'react';

async function api(path, opts) {
  // Phase 13: never serve the post-mutation refetch from the
  // browser HTTP cache (deleted photos otherwise stayed on screen
  // until a manual reload).
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

export default function MediaPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const fileRef = useRef(null);

  async function load() {
    const d = await api('/api/me/media');
    // Phase 13: a failed list fetch used to blank the grid (or
    // leave it stale) without a word — keep the current items and
    // show the server's error instead.
    if (d.error) setError(d.error);
    else setItems(d.media || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function handleUpload(e) {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    setError('');
    try {
      for (const file of files) {
        const form = new FormData();
        form.append('file', file);
        // eslint-disable-next-line no-await-in-loop
        const res = await fetch('/api/me/upload', { method: 'POST', body: form });
        // eslint-disable-next-line no-await-in-loop
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) throw new Error(data.error || 'আপলোড করা যায়নি।');
      }
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function remove(m) {
    if (!confirm('এই ছবিটি মিডিয়া লাইব্রেরি থেকে মুছে ফেলবেন? (যেসব পেজ/প্রোডাক্টে ছবিটি ব্যবহৃত হয়েছে, সেগুলোর লিংক ভেঙে যেতে পারে।)')) return;
    setError('');
    const data = await api('/api/me/media', { method: 'DELETE', body: JSON.stringify({ id: m.id }) });
    if (data.error) return setError(data.error);
    setItems((prev) => prev.filter((x) => x.id !== m.id));
    load();
  }

  async function copyUrl(m) {
    try {
      await navigator.clipboard.writeText(new URL(m.url, window.location.origin).href);
      setCopied(m.id);
      setTimeout(() => setCopied(''), 1500);
    } catch { /* clipboard unavailable */ }
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h1 style={{ marginRight: 'auto' }}>মিডিয়া লাইব্রেরি</h1>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif"
          multiple hidden onChange={handleUpload} />
        <button className="btn" disabled={uploading} onClick={() => fileRef.current && fileRef.current.click()}>
          {uploading ? 'আপলোড হচ্ছে…' : '📤 ছবি আপলোড করুন'}
        </button>
      </div>
      <p className="muted">JPG, PNG, WebP বা GIF — সর্বোচ্চ ৫ MB করে। আপলোড করা ছবি প্রোডাক্ট ফর্ম ও পেজ এডিটরে বেছে নেওয়া যাবে।</p>
      {error && <p className="error">{error}</p>}
      {loading ? (
        <p className="muted">লোড হচ্ছে…</p>
      ) : items.length === 0 ? (
        <p className="muted">এখনো কোনো ছবি আপলোড হয়নি।</p>
      ) : (
        <div className="media-lib-grid">
          {items.map((m) => (
            <div className="media-lib-item" key={m.id}>
              <img src={m.url} alt={m.name || ''} loading="lazy" />
              <div className="media-lib-name" title={m.name}>{m.name || 'ছবি'}</div>
              <div style={{ display: 'flex', gap: 6, padding: '0 8px 8px' }}>
                <button className="btn secondary small" onClick={() => copyUrl(m)}>
                  {copied === m.id ? '✓ কপি হয়েছে' : 'লিংক কপি'}
                </button>
                <button className="btn danger small" onClick={() => remove(m)}>মুছুন</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
