'use client';
// Pages list (demo pattern): page-head + "＋ নতুন পেজ" CTA, one
// .order-card.product-row per page with inline row-action messages.
// Creation lives at /dashboard/pages/new (template screenshot picker);
// title editing lives in the editor — no prompt() rename here.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TEMPLATES } from '@/lib/templates';
import { SkeletonList } from '@/components/Skeleton';

async function api(path, opts) {
  // Phase 13: cache:'no-store' — the post-mutation refetch must never
  // be answered from the browser HTTP cache (deleted/created items
  // otherwise look unchanged until a manual reload).
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

function templateName(templateId) {
  return TEMPLATES.find((t) => t.id === templateId)?.name || templateId || '—';
}

function attachedCount(p) {
  if (Array.isArray(p.productIds) && p.productIds.length) return p.productIds.length;
  return p.productId ? 1 : 0;
}

export default function PagesPage() {
  const [pages, setPages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  // Inline per-row feedback: { [pageId]: { ok: bool, text } }
  const [rowMsg, setRowMsg] = useState({});
  const [busyId, setBusyId] = useState('');

  async function load() {
    const p = await api('/api/me/pages');
    if (p.error) setErrMsg(p.error);
    else setPages(p.pages || []);
    setLoaded(true);
  }
  useEffect(() => { load(); }, []);

  function setMsg(id, ok, text) {
    setRowMsg((prev) => ({ ...prev, [id]: { ok, text } }));
  }

  // Duplicate: create a fresh page from the same template carrying
  // title + " (কপি)", the single/attached products and the delivery
  // settings (POST /api/me/pages accepts all of those), then — when
  // the source page's sections were edited away from the template
  // defaults — PATCH the copied sections onto the new page so the
  // copy is exact. The new row is inserted in place, no reload.
  async function duplicate(page) {
    setBusyId(page.id);
    setMsg(page.id, true, '');
    const body = {
      title: `${page.title} (কপি)`,
      templateId: page.templateId || 'classic-sales',
      productId: page.productId || '',
      productIds: Array.isArray(page.productIds) ? page.productIds : [],
    };
    if (page.delivery) body.delivery = page.delivery;
    const data = await api('/api/me/pages', { method: 'POST', body: JSON.stringify(body) });
    if (data.error || !data.page) {
      setBusyId('');
      return setMsg(page.id, false, data.error || 'কপি করা যায়নি। আবার চেষ্টা করুন।');
    }
    let copy = data.page;
    const srcSections = Array.isArray(page.sections) ? page.sections : [];
    if (JSON.stringify(srcSections) !== JSON.stringify(copy.sections || [])) {
      const patched = await api('/api/me/pages', {
        method: 'PATCH',
        body: JSON.stringify({ id: copy.id, sections: srcSections }),
      });
      if (patched.error) {
        // The copy exists but with template-default sections — keep it
        // in the list and say exactly what did not carry over.
        setPages((prev) => {
          const i = prev.findIndex((x) => x.id === page.id);
          const next = [...prev];
          next.splice(i + 1, 0, copy);
          return next;
        });
        setBusyId('');
        return setMsg(page.id, false, `কপি তৈরি হয়েছে, তবে সেকশনগুলো হুবহু কপি হয়নি: ${patched.error}`);
      }
      if (patched.page) copy = patched.page;
    }
    setPages((prev) => {
      const i = prev.findIndex((x) => x.id === page.id);
      const next = [...prev];
      next.splice(i + 1, 0, copy);
      return next;
    });
    setBusyId('');
    setMsg(page.id, true, `কপি তৈরি হয়েছে: /s/${copy.slug}`);
  }

  async function remove(page) {
    if (!confirm(`"${page.title}" পেজটি মুছে ফেলবেন?`)) return;
    setBusyId(page.id);
    const data = await api('/api/me/pages', { method: 'DELETE', body: JSON.stringify({ id: page.id }) });
    setBusyId('');
    // Phase 13: a failed delete surfaces the server's error inline on
    // the row instead of failing in silence.
    if (data.error) return setMsg(page.id, false, data.error);
    // Optimistic local removal + authoritative refetch — the item
    // leaves the screen immediately, reload or not.
    setPages((prev) => prev.filter((x) => x.id !== page.id));
    load();
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">আমার ল্যান্ডিং পেজ</h1>
        <Link className="cta-btn add-btn" href="/dashboard/pages/new">＋ নতুন পেজ</Link>
      </div>

      {errMsg && <p className="form-error">{errMsg}</p>}

      {pages.map((p) => {
        const cd = p.customDomain || null;
        const msg = rowMsg[p.id];
        return (
          <div className="order-card product-row" key={p.id}>
            <div>
              <b>{p.title}</b>{' '}
              <a className="page-tag" href={`/s/${p.slug}`} target="_blank" rel="noreferrer">/s/{p.slug}</a>
              {cd && (
                <span className={`active-badge ${cd.status === 'active' ? 'on' : 'off'}`}>
                  {cd.hostname} — {cd.status === 'active' ? 'সক্রিয়' : 'অপেক্ষমাণ'}
                </span>
              )}
              <div className="muted">
                টেমপ্লেট: {templateName(p.templateId)} · {(p.sections || []).length}টি সেকশন ·{' '}
                {attachedCount(p)}টি প্রোডাক্ট সংযুক্ত
              </div>
              {msg?.text && (
                <div className={`row-action-msg ${msg.ok ? 'ok' : 'err'}`}>{msg.text}</div>
              )}
            </div>
            <div className="product-actions">
              <Link className="edit-btn" href={`/dashboard/pages/${p.id}/edit`}>এডিট করুন</Link>
              <a className="edit-btn" href={`/s/${p.slug}`} target="_blank" rel="noreferrer">লাইভ দেখুন</a>
              <button type="button" className="edit-btn" disabled={busyId === p.id}
                onClick={() => duplicate(p)}>
                {busyId === p.id ? 'অপেক্ষা করুন…' : 'ডুপ্লিকেট'}
              </button>
              <button type="button" className="danger-btn" disabled={busyId === p.id}
                onClick={() => remove(p)}>মুছুন</button>
            </div>
          </div>
        );
      })}

      {loaded && pages.length === 0 && !errMsg && (
        <p className="admin-empty">
          এখনো কোনো পেজ তৈরি হয়নি।{' '}
          <Link href="/dashboard/pages/new">প্রথম পেজটি তৈরি করুন</Link>
        </p>
      )}
      {!loaded && <SkeletonList />}
    </>
  );
}
