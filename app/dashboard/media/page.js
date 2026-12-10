'use client';
// Media library (Phase 9 + dashboard parity) — the tenant's own
// uploads in a grid: upload (multiple, appended in place from the
// upload response), copy URL, delete (optimistic + rollback),
// bulk select + bulk delete. The same library feeds the picker
// modal used by the product form and the page editor.
// Folders/move are deferred: they need a data-shape/API change.
import { useEffect, useRef, useState } from 'react';
import { SkeletonCards, BusyText } from '@/components/Skeleton';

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
  const [okMsg, setOkMsg] = useState('');
  const [copied, setCopied] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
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

  function flash(ok, err) {
    setOkMsg(ok || '');
    setError(err || '');
  }

  async function handleUpload(e) {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    flash('');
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
        if (!res.ok || !data.ok) throw new Error(data.error || 'আপলোড করা যায়নি।');
        // Upload returns { ok, url, media } — append the record in
        // place; only refetch if a response ever lacks the record.
        if (data.media && data.media.id) uploaded.push(data.media);
        else needRefetch = true;
      }
    } catch (err) {
      flash('', err.message);
    } finally {
      if (uploaded.length) {
        setItems((prev) => {
          const known = new Set(prev.map((x) => x.id));
          return [...uploaded.filter((m) => !known.has(m.id)), ...prev];
        });
      }
      if (needRefetch) await load();
      if (uploaded.length) setOkMsg(`${uploaded.length}টি ছবি আপলোড হয়েছে।`);
      setUploading(false);
    }
  }

  async function remove(m) {
    if (!confirm('এই ছবিটি মিডিয়া লাইব্রেরি থেকে মুছে ফেলবেন? (যেসব পেজ/প্রোডাক্টে ছবিটি ব্যবহৃত হয়েছে, সেগুলোর লিংক ভেঙে যেতে পারে।)')) return;
    const snapshot = items;
    setItems((prev) => prev.filter((x) => x.id !== m.id));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(m.id);
      return next;
    });
    const data = await api('/api/me/media', { method: 'DELETE', body: JSON.stringify({ id: m.id }) });
    if (data.error) {
      setItems(snapshot);
      return flash('', data.error);
    }
    flash('ছবিটি মুছে ফেলা হয়েছে।');
  }

  function toggleSelected(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function bulkRemove() {
    const ids = [...selected];
    if (!ids.length) return;
    if (!confirm(`বাছাই করা ${ids.length}টি ছবি মুছে ফেলবেন? (যেসব পেজ/প্রোডাক্টে ছবিগুলো ব্যবহৃত হয়েছে, সেগুলোর লিংক ভেঙে যেতে পারে।)`)) return;
    setBulkBusy(true);
    flash('');
    setItems((prev) => prev.filter((x) => !selected.has(x.id)));
    let failed = 0;
    for (const id of ids) {
      // eslint-disable-next-line no-await-in-loop
      const data = await api('/api/me/media', { method: 'DELETE', body: JSON.stringify({ id }) });
      if (data.error) failed += 1;
    }
    setSelected(new Set());
    setBulkBusy(false);
    if (failed) {
      // Partial failure: refetch (no-store) so the survivors come
      // back on screen instead of vanishing silently.
      await load();
      flash('', `${failed}টি ছবি মোছা যায়নি — বাকিগুলো মুছে ফেলা হয়েছে।`);
    } else {
      flash(`${ids.length}টি ছবি মুছে ফেলা হয়েছে।`);
    }
  }

  async function copyUrl(m) {
    try {
      await navigator.clipboard.writeText(new URL(m.url, window.location.origin).href);
      setCopied(m.id);
      setTimeout(() => setCopied(''), 1500);
    } catch {
      flash('', 'লিংক কপি করা যায়নি — ব্রাউজার অনুমতি দেয়নি।');
    }
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">
          মিডিয়া লাইব্রেরি <span className="muted">({items.length}টি)</span>
        </h1>
        <span className="media-upload-row">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif"
            multiple hidden onChange={handleUpload} />
          <button type="button" className="cta-btn add-btn" disabled={uploading}
            onClick={() => fileRef.current && fileRef.current.click()}>
            {uploading ? <BusyText>আপলোড হচ্ছে…</BusyText> : 'ছবি আপলোড করুন'}
          </button>
        </span>
      </div>
      <p className="settings-note">
        JPG, PNG, WebP বা GIF — সর্বোচ্চ ৫ MB করে। আপলোড করা ছবি প্রোডাক্ট ফর্ম ও পেজ এডিটরে বেছে নেওয়া যাবে।
      </p>
      {okMsg && <p className="save-ok">{okMsg}</p>}
      {error && <p className="form-error">{error}</p>}

      {selected.size > 0 && (
        <div className="bulk-bar">
          <span>{selected.size}টি ছবি বাছাই হয়েছে</span>
          <button type="button" className="danger-btn" disabled={bulkBusy} onClick={bulkRemove}>
            {bulkBusy ? <BusyText>মোছা হচ্ছে…</BusyText> : 'বাছাই করা ছবি মুছুন'}
          </button>
          <button type="button" className="dash-btn alt" disabled={bulkBusy}
            onClick={() => setSelected(new Set())}>
            নির্বাচন বাতিল
          </button>
        </div>
      )}

      {loading ? (
        <SkeletonCards count={8} />
      ) : items.length === 0 ? (
        <p className="admin-empty">এখনো কোনো ছবি আপলোড হয়নি।</p>
      ) : (
        <div className="media-grid">
          {items.map((m) => (
            <div className={'media-cell' + (selected.has(m.id) ? ' picked' : '')} key={m.id}>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={selected.has(m.id)}
                  onChange={() => toggleSelected(m.id)}
                  aria-label={`${m.name || 'ছবি'} বাছাই করুন`}
                />
                বাছাই
              </label>
              <img src={m.url} alt={m.name || ''} loading="lazy" />
              <div className="media-name" title={m.name}>{m.name || 'ছবি'}</div>
              <div className="media-actions">
                <button type="button" className="edit-btn" onClick={() => copyUrl(m)}>
                  {copied === m.id ? '✓ কপি হয়েছে' : 'লিংক কপি'}
                </button>
                <button type="button" className="danger-btn" onClick={() => remove(m)}>মুছুন</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
