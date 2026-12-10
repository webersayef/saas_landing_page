'use client';
// Media library picker modal (Phase 9) — ported from the demo's
// MediaPicker. Loads the TENANT's own uploads from /api/me/media,
// lets them tick one or more images, and can upload new files
// straight into the library. Calls onPick([url, ...]).
import { useCallback, useEffect, useRef, useState } from 'react';

export default function MediaPicker({ open, onClose, onPick }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState(() => new Set());
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/me/media', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || 'load failed');
      setItems(Array.isArray(data.media) ? data.media : []);
    } catch (err) {
      setError(err.message === 'load failed' ? 'মিডিয়া লোড করা যায়নি।' : err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setPicked(new Set());
      load();
    }
  }, [open, load]);

  if (!open) return null;

  function toggle(url) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  }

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
        if (!res.ok || !data.ok) throw new Error(data.error || 'upload failed');
      }
      await load();
    } catch (err) {
      setError(err.message === 'upload failed' ? 'আপলোড করা যায়নি, আবার চেষ্টা করুন।' : err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="media-modal-backdrop" role="dialog" aria-modal="true">
      <div className="media-modal">
        <div className="media-modal-head">
          <strong>মিডিয়া থেকে বাছুন</strong>
          <span style={{ display: 'flex', gap: 8 }}>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              hidden
              onChange={handleUpload}
            />
            <button type="button" className="btn secondary small" disabled={uploading}
              onClick={() => fileRef.current && fileRef.current.click()}>
              {uploading ? 'আপলোড হচ্ছে…' : 'নতুন আপলোড'}
            </button>
            <button type="button" className="btn danger small" onClick={onClose}>বন্ধ করুন</button>
          </span>
        </div>

        {error && <p className="error">{error}</p>}
        {loading ? (
          <p className="muted">লোড হচ্ছে…</p>
        ) : items.length === 0 ? (
          <p className="muted">মিডিয়া লাইব্রেরিতে এখনো কোনো ছবি নেই — "নতুন আপলোড" দিয়ে যোগ করুন।</p>
        ) : (
          <div className="media-grid">
            {items.map((m) => (
              <button
                type="button"
                key={m.id}
                className={'media-cell' + (picked.has(m.url) ? ' picked' : '')}
                onClick={() => toggle(m.url)}
                title={m.name || m.url}
              >
                <img src={m.url} alt={m.name || ''} loading="lazy" />
                {picked.has(m.url) && <span className="media-picked">✓</span>}
              </button>
            ))}
          </div>
        )}

        <div className="media-modal-foot">
          <span className="muted">{picked.size}টি ছবি বাছাই হয়েছে</span>
          <button
            type="button"
            className="btn"
            disabled={picked.size === 0}
            onClick={() => { onPick([...picked]); onClose(); }}
          >
            যোগ করুন
          </button>
        </div>
      </div>
    </div>
  );
}
