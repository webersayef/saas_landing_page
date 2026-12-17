'use client';
// Phase 41 — live subdomain availability while typing. Debounced
// check against /api/me/slug-check; shows ✓ available, or taken/
// reserved with tappable suggestions. onState lets the parent block
// Save while the name is unavailable.
import { useEffect, useRef, useState } from 'react';

export default function SlugCheck({ slug, excludePageId = null, onPick, onState }) {
  const [state, setState] = useState(null); // {slug, available, reason, suggestions}
  const [checking, setChecking] = useState(false);
  const seq = useRef(0);
  const value = String(slug || '').trim();

  useEffect(() => {
    if (!value) { setState(null); onState?.(null); return undefined; }
    setChecking(true);
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const q = new URLSearchParams({ slug: value });
        if (excludePageId) q.set('excludePageId', excludePageId);
        const res = await fetch(`/api/me/slug-check?${q}`, { cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (seq.current !== mine) return;
        setState(data);
        onState?.(data);
      } catch {
        if (seq.current === mine) { setState(null); onState?.(null); }
      } finally {
        if (seq.current === mine) setChecking(false);
      }
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, excludePageId]);

  if (!value) return null;
  if (checking && !state) return <p className="slug-check checking">লিংকের নাম যাচাই হচ্ছে…</p>;
  if (!state) return null;
  if (state.available) {
    return <p className="slug-check ok">✓ এই লিংকের নামটি ফাঁকা আছে — {state.slug}.funnelbd.com</p>;
  }
  return (
    <div className="slug-check bad">
      <p>{state.reason === 'reserved'
        ? '✕ এই লিংকের নামটি সংরক্ষিত — অন্য নাম দিন।'
        : '✕ এই লিংকের নাম অন্য পেজে ব্যবহৃত হচ্ছে — অন্য নাম দিন।'}</p>
      {state.suggestions?.length > 0 && (
        <p className="slug-suggestions">ফাঁকা আছে:{' '}
          {state.suggestions.map((s) => (
            <button key={s} type="button" className="slug-suggest-btn"
              onClick={() => onPick?.(s)}>{s}</button>
          ))}
        </p>
      )}
    </div>
  );
}
