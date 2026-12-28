'use client';
// Phase 29 — page list only. Per page: এডিট করুন (design editor,
// opens in a NEW TAB) | ডুপ্লিকেট | মুছুন | সেটিংস (product /
// domain / delivery / URL / checkout form, beside delete).
// Style lives in the editor, domain in সেটিংস — the old স্টাইল /
// ডোমেইন কানেক্ট tabs are gone. Customer-facing links are the
// subdomain + custom domain; /s/ keeps working silently as backup.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TEMPLATES } from '@/lib/templates';
import { subdomainHost, subdomainUrl, isAsciiSlug } from '@/lib/page-links';
import { SkeletonList } from '@/components/Skeleton';
import CopyLink from '@/components/CopyLink';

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
  const [plan, setPlan] = useState(undefined); // undefined=loading, null=no subscription
  const [loaded, setLoaded] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  // Inline per-row feedback: { [pageId]: { ok: bool, text } }
  const [rowMsg, setRowMsg] = useState({});
  const [busyId, setBusyId] = useState('');

  async function load() {
    const p = await api('/api/me/pages');
    if (p.error) setErrMsg(p.error);
    else { setPages(p.pages || []); setPlan(p.plan || null); }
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
      autoSlug: true, // duplicate may suffix; manual creation may not
      title: `${page.title} (কপি)`,
      templateId: page.templateId || 'classic-sales',
      productId: page.productId || '',
      productIds: Array.isArray(page.productIds) ? page.productIds : [],
    };
    if (page.delivery) body.delivery = page.delivery;
    if (page.design) body.design = page.design;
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
    setMsg(page.id, true, `কপি তৈরি হয়েছে: ${subdomainHost(copy.slug)}`);
  }

  async function saveTemplate(page) {
    setBusyId(page.id);
    const data = await api('/api/me/my-templates', {
      method: 'POST', body: JSON.stringify({ pageId: page.id, name: page.title }),
    });
    setBusyId('');
    setMsg(page.id, !data.error,
      data.error || 'টেমপ্লেট হিসেবে সেভ হয়েছে — নতুন পেজ তৈরিতে "আমার টেমপ্লেট" থেকে ব্যবহার করুন।');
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

  const emptyState = loaded && pages.length === 0 && !errMsg && (
    <section className="pages-empty" aria-label="ল্যান্ডিং পেজ নেই">
      <span className="pages-empty-icon" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/></svg>
      </span>
      <h2>আপনার এই মুহূর্তে কোনো ল্যান্ডিং পেজ নেই</h2>
      {plan ? (
        <Link className="main-add-btn" href="/dashboard/pages/new"><span aria-hidden="true">+</span> নতুন পেজ</Link>
      ) : (
        <Link className="subscription-btn" href="/dashboard/wallet#packages">সাবস্ক্রিপশন কিনুন</Link>
      )}
    </section>
  );

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">আমার ল্যান্ডিং পেজ</h1>
        {plan && <Link className="main-add-btn" href="/dashboard/pages/new"><span aria-hidden="true">+</span> নতুন পেজ</Link>}
      </div>

      {errMsg && <p className="form-error">{errMsg}</p>}
      {!loaded && <SkeletonList />}

      {loaded && (
        <>
          {pages.map((p) => {
            const cd = p.customDomain || null;
            const msg = rowMsg[p.id];
            return (
              <div className="order-card product-row" key={p.id}>
                <div>
                  <b>{p.title}</b>{' '}
                  <CopyLink url={subdomainUrl(p.slug)} label={subdomainHost(p.slug)} />
                  {cd && (
                    <span className={`active-badge ${cd.status === 'active' ? 'on' : 'off'}`}>
                      {cd.hostname} — {cd.status === 'active' ? 'সক্রিয়' : 'অপেক্ষমাণ'}
                    </span>
                  )}
                  {!isAsciiSlug(p.slug) && (
                    <div className="slug-warn">
                      লিংকের নাম বাংলায় — সাবডোমেইনটা ব্রাউজারে কুৎসিত (xn--…) দেখাবে।
                      নতুন পেজে ইংরেজি লিংক-নাম দিলে সুন্দর সাবডোমেইন পাবেন।
                    </div>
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
                  <Link className="edit-btn" href={`/dashboard/pages/${p.id}/edit`}
                    target="_blank" rel="noreferrer">এডিট করুন</Link>
                  <button type="button" className="edit-btn" disabled={busyId === p.id}
                    onClick={() => duplicate(p)}>
                    {busyId === p.id ? 'অপেক্ষা করুন…' : 'ডুপ্লিকেট'}
                  </button>
                  <button type="button" className="edit-btn" disabled={busyId === p.id}
                    onClick={() => saveTemplate(p)}>টেমপ্লেট হিসেবে সেভ</button>
                  <button type="button" className="danger-btn" disabled={busyId === p.id}
                    onClick={() => remove(p)}>মুছুন</button>
                  <Link className="edit-btn gear-btn" href={`/dashboard/pages/${p.id}/settings`}
                    title="সেটিংস" aria-label="সেটিংস">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                  </Link>
                </div>
              </div>
            );
          })}
          {emptyState}
        </>
      )}

    </>
  );
}
