'use client';
// Media library picker modal (Phase 9) — ported from the demo's
// MediaPicker. Loads the TENANT's own uploads from /api/me/media,
// lets them tick one or more images, and can upload new files
// straight into the library (appended in place from the upload
// response, auto-picked). Calls onPick([url, ...]).
// Dashboard parity: same media-cell markup as the library page,
// demo modal classes, form-error feedback.
import { useCallback, useEffect, useRef, useState } from 'react';
import { SkeletonCards, BusyText } from './Skeleton';

export default function MediaPicker({ open, onClose, onPick, multiple = true }) {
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
      if (!multiple) return prev.has(url) ? new Set() : new Set([url]);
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
    const uploaded = [];
    let needRefetch = false;
    try {
      for (const file of files) {
        const form = new FormData();
        form.append('file', file);
        // eslint-disable-next-line no-await-in-loop
        const res = await fetch('/api/me/upload', { method: 'POST', body: form });
        // eslint-disable-next-line no-await-in-loop
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) throw new Error(data.error || 'upload failed');
        // Upload returns { ok, url, media } — append the record in
        // place; only refetch if a response ever lacks the record.
        if (data.media && data.media.id) uploaded.push(data.media);
        if (!multiple) break;
        else needRefetch = true;
      }
    } catch (err) {
      setError(err.message === 'upload failed' ? 'আপলোড করা যায়নি, আবার চেষ্টা করুন।' : err.message);
    } finally {
      if (uploaded.length) {
        setItems((prev) => {
          const known = new Set(prev.map((x) => x.id));
          return [...uploaded.filter((m) => !known.has(m.id)), ...prev];
        });
        setPicked((prev) => new Set([...prev, ...uploaded.map((m) => m.url)]));
      }
      if (needRefetch) await load();
      setUploading(false);
    }
  }

  return (
    <div
      className="media-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="media-modal">
        <div className="media-modal-head">
          <strong>মিডিয়া থেকে বাছুন</strong>
          <span className="media-upload-row">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple={multiple}
              hidden
              onChange={handleUpload}
            />
            <button type="button" className="dash-btn alt" disabled={uploading}
              onClick={() => fileRef.current && fileRef.current.click()}>
              {uploading ? <BusyText>আপলোড হচ্ছে…</BusyText> : 'নতুন আপলোড'}
            </button>
            <button type="button" className="dash-btn alt" onClick={onClose}>বন্ধ করুন</button>
          </span>
        </div>

        {error && <p className="form-error">{error}</p>}
        {loading ? (
          <SkeletonCards count={6} />
        ) : items.length === 0 ? (
          <p className="admin-empty">মিডিয়া লাইব্রেরিতে এখনো কোনো ছবি নেই — &quot;নতুন আপলোড&quot; দিয়ে যোগ করুন।</p>
        ) : (
          <div className="media-grid">
            {items.map((m) => (
              <button
                type="button"
                key={m.id}
                className={'media-cell' + (picked.has(m.url) ? ' picked' : '')}
                onClick={() => toggle(m.url)}
                title={m.name || m.url}
                aria-pressed={picked.has(m.url)}
              >
                <img src={m.url} alt={m.name || ''} loading="lazy" />
                <span className="media-name">{m.name || 'ছবি'}</span>
                {picked.has(m.url) && <span className="media-picked">✓</span>}
              </button>
            ))}
          </div>
        )}

        <div className="media-modal-foot">
          <span className="muted">{multiple ? `${picked.size}টি ছবি বাছাই হয়েছে` : (picked.size ? '১টি ছবি বাছাই হয়েছে' : 'একটি ছবি বাছুন')}</span>
          <button type="button" className="dash-btn alt" onClick={onClose}>বাতিল</button>
          <button
            type="button"
            className="cta-btn add-btn"
            disabled={picked.size === 0}
            onClick={() => { onPick([...picked]); onClose(); }}
          >
            {multiple ? 'যোগ করুন' : 'এই ছবিটি ব্যবহার করুন'}
          </button>
        </div>
      </div>
    </div>
  );
}
