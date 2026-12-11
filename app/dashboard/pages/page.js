'use client';
// Phase 21 — Landing Pages, organised into tabs (owner request):
//   পেজসমূহ      — page list + নতুন পেজ (creation flow unchanged)
//   স্টাইল        — per-page font + order-button style/animation
//                   (same PageDesignCard as the editor) + apply-to-all
//   ডোমেইন কানেক্ট — domain management in ONE place per page: free
//                   subdomain link with copy button + custom domain
//                   connect/DNS/verify (same DomainCard as the editor)
// Customer-facing links are the subdomain + custom domain; the /s/
// path keeps working silently as a backup and is no longer promoted.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TEMPLATES } from '@/lib/templates';
import { cleanPageDesign } from '@/lib/page-design';
import { subdomainHost, subdomainUrl, customerLink, isAsciiSlug } from '@/lib/page-links';
import { SkeletonList, BusyText } from '@/components/Skeleton';
import CopyLink from '@/components/CopyLink';
import DomainCard from '@/components/DomainCard';
import PageDesignCard from '@/components/PageDesignCard';

async function api(path, opts) {
  // Phase 13: cache:'no-store' — the post-mutation refetch must never
  // be answered from the browser HTTP cache (deleted/created items
  // otherwise look unchanged until a manual reload).
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

const TABS = [
  { id: 'pages', label: 'পেজসমূহ' },
  { id: 'style', label: 'স্টাইল' },
  { id: 'domain', label: 'ডোমেইন কানেক্ট' },
];

function templateName(templateId) {
  return TEMPLATES.find((t) => t.id === templateId)?.name || templateId || '—';
}

function attachedCount(p) {
  if (Array.isArray(p.productIds) && p.productIds.length) return p.productIds.length;
  return p.productId ? 1 : 0;
}

// Shared page picker for the স্টাইল / ডোমেইন কানেক্ট tabs.
function PagePicker({ pages, value, onChange, id }) {
  return (
    <div className="field lp-page-picker">
      <label htmlFor={id}>কোন পেজের জন্য?</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {pages.map((p) => (
          <option key={p.id} value={p.id}>{p.title} — {subdomainHost(p.slug)}</option>
        ))}
      </select>
    </div>
  );
}

export default function PagesPage() {
  const [tab, setTab] = useState('pages');
  const [pages, setPages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  // Inline per-row feedback: { [pageId]: { ok: bool, text } }
  const [rowMsg, setRowMsg] = useState({});
  const [busyId, setBusyId] = useState('');
  // স্টাইল / ডোমেইন ট্যাবের জন্য বাছাই করা পেজ।
  const [selectedId, setSelectedId] = useState('');
  const [design, setDesign] = useState(() => cleanPageDesign(null));
  const [styleBusy, setStyleBusy] = useState('');
  const [styleMsg, setStyleMsg] = useState(null); // { ok, text }

  async function load() {
    const p = await api('/api/me/pages');
    if (p.error) setErrMsg(p.error);
    else {
      setPages(p.pages || []);
      setSelectedId((prev) => prev || (p.pages?.[0]?.id ?? ''));
    }
    setLoaded(true);
  }
  useEffect(() => {
    load();
    // Deep link: /dashboard/pages?tab=style|domain (sidebar submenu).
    const wanted = new URLSearchParams(window.location.search).get('tab');
    if (wanted && TABS.some((t) => t.id === wanted)) setTab(wanted);
  }, []);

  function switchTab(next) {
    setTab(next);
    window.dispatchEvent(new CustomEvent('funnelbd:pages-tab', { detail: next }));
    const url = next === 'pages' ? '/dashboard/pages' : `/dashboard/pages?tab=${next}`;
    window.history.replaceState(null, '', url);
  }

  const selectedPage = pages.find((p) => p.id === selectedId) || pages[0] || null;

  // Style tab edits a local copy; switching page reloads its design.
  useEffect(() => {
    if (selectedPage) setDesign(cleanPageDesign(selectedPage.design));
    setStyleMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPage?.id]);

  function setMsg(id, ok, text) {
    setRowMsg((prev) => ({ ...prev, [id]: { ok, text } }));
  }

  async function saveStyle(applyAll) {
    if (!selectedPage) return;
    setStyleBusy(applyAll ? 'all' : 'one');
    setStyleMsg(null);
    const targets = applyAll ? pages : [selectedPage];
    let failed = 0;
    for (const target of targets) {
      const data = await api('/api/me/pages', {
        method: 'PATCH',
        body: JSON.stringify({ id: target.id, design }),
      });
      if (data.error || !data.page) failed += 1;
      else setPages((prev) => prev.map((x) => (x.id === target.id ? data.page : x)));
    }
    setStyleBusy('');
    if (failed) {
      setStyleMsg({ ok: false, text: `${failed}টি পেজে স্টাইল সেভ হয়নি — আবার চেষ্টা করুন।` });
    } else {
      setStyleMsg({
        ok: true,
        text: applyAll
          ? `স্টাইল সব ${targets.length}টি পেজে প্রয়োগ হয়েছে।`
          : `“${selectedPage.title}” পেজের স্টাইল সেভ হয়েছে।`,
      });
    }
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
    <p className="admin-empty">
      এখনো কোনো পেজ তৈরি হয়নি।{' '}
      <Link href="/dashboard/pages/new">প্রথম পেজটি তৈরি করুন</Link>
    </p>
  );

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">আমার ল্যান্ডিং পেজ</h1>
        <Link className="cta-btn add-btn" href="/dashboard/pages/new">＋ নতুন পেজ</Link>
      </div>

      <div className="lp-tabs" role="tablist" aria-label="ল্যান্ডিং পেজের বিভাগ">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`lp-tab${tab === t.id ? ' active' : ''}`}
            onClick={() => switchTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {errMsg && <p className="form-error">{errMsg}</p>}
      {!loaded && <SkeletonList />}

      {loaded && tab === 'pages' && (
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
                  <Link className="edit-btn" href={`/dashboard/pages/${p.id}/edit`}>এডিট করুন</Link>
                  <a className="edit-btn" href={customerLink(p)} target="_blank" rel="noreferrer">লাইভ দেখুন</a>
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
          {emptyState}
        </>
      )}

      {loaded && tab === 'style' && (
        <>
          <p className="settings-note lp-tab-intro">
            প্রতিটি পেজের ফন্ট আর অর্ডার বাটনের স্টাইল/অ্যানিমেশন এখান থেকে বদলান —
            এডিটরের ভিতরেও একই সেটিংস আছে। চাইলে একই স্টাইল সব পেজে একসাথে প্রয়োগ করুন।
          </p>
          {emptyState}
          {selectedPage && (
            <>
              <PagePicker pages={pages} value={selectedPage.id}
                onChange={setSelectedId} id="style-page-picker" />
              <PageDesignCard design={design} onChange={setDesign}
                saveNote="নিচের বাটনে সেভ করলেই পেজে প্রযোজ্য হবে।" />
              {styleMsg && (
                <p className={styleMsg.ok ? 'save-ok' : 'form-error'}>{styleMsg.text}</p>
              )}
              <div className="lp-style-actions">
                <button type="button" className="cta-btn add-btn" disabled={!!styleBusy}
                  onClick={() => saveStyle(false)}>
                  {styleBusy === 'one' ? <BusyText>সেভ হচ্ছে…</BusyText> : 'এই পেজে সেভ করুন'}
                </button>
                {pages.length > 1 && (
                  <button type="button" className="dash-btn alt" disabled={!!styleBusy}
                    onClick={() => saveStyle(true)}>
                    {styleBusy === 'all' ? <BusyText>প্রয়োগ হচ্ছে…</BusyText> : `সব ${pages.length}টি পেজে প্রয়োগ করুন`}
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}

      {loaded && tab === 'domain' && (
        <>
          <p className="settings-note lp-tab-intro">
            প্রতিটি পেজের ডোমেইন এখানেই সামলান — ফ্রি সাবডোমেইন লিংক কপি করে
            কাস্টমারকে দিন, অথবা নিজের কেনা কাস্টম ডোমেইন কানেক্ট করুন।
          </p>
          {emptyState}
          {selectedPage && (
            <>
              <PagePicker pages={pages} value={selectedPage.id}
                onChange={setSelectedId} id="domain-page-picker" />
              <section className="settings-group">
                <h2 className="section-title">ফ্রি সাবডোমেইন লিংক</h2>
                <p className="settings-note">
                  এই লিংকটাই কাস্টমারকে দিন — অ্যাড, ফেসবুক পোস্ট বা WhatsApp-এ
                  পেস্ট করলেই পেজ খুলবে। আলাদা করে কিছু সেটআপ করতে হবে না।
                </p>
                <CopyLink url={subdomainUrl(selectedPage.slug)}
                  label={subdomainHost(selectedPage.slug)} />
                {!isAsciiSlug(selectedPage.slug) && (
                  <p className="slug-warn">
                    এই পেজের লিংকের নাম বাংলায়, তাই সাবডোমেইনটা ব্রাউজারে
                    কুৎসিত (xn--…) দেখাবে — লিংক কাজ করবে, তবে নতুন পেজ বানানোর
                    সময় ইংরেজি লিংক-নাম (যেমন hijab) দিলে সুন্দর সাবডোমেইন পাবেন।
                  </p>
                )}
                <p className="settings-note">
                  পুরনো /s/{selectedPage.slug} লিংকটাও ব্যাকআপ হিসেবে কাজ করবে।
                </p>
              </section>
              {/* key: switching page remounts the card with that page's
                  own custom-domain state. */}
              <DomainCard key={selectedPage.id} pageId={selectedPage.id}
                initial={selectedPage.customDomain || null} />
            </>
          )}
        </>
      )}
    </>
  );
}
