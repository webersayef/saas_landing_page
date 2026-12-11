'use client';
// Visual page editor: tabbed (সাধারণ / প্রোডাক্ট / ডেলিভারি / ডোমেইন /
// সেকশন) grouping of the existing cards, with the live preview iframe
// kept alongside regardless of tab. Section list operations come from
// lib/page-sections.js (shared with the API's server-side sanitiser);
// saving goes through PATCH /api/me/pages, which is tenant-scoped —
// only the owner can save.
import { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SECTIONS, SECTION_TYPES, TEMPLATES } from '@/lib/templates';
import {
  insertSection, removeSection, moveSection, reorderSection,
  toggleSectionHidden, setSectionData,
} from '@/lib/page-sections';
import { dnsInstructionsFor } from '@/lib/custom-domain';
import { getPageDelivery } from '@/lib/checkout';
import {
  PAGE_FONTS, BUTTON_STYLES, BUTTON_ANIMATIONS,
  cleanPageDesign, googleFontsHref,
} from '@/lib/page-design';
import MediaPicker from '@/components/MediaPicker';
import { SkeletonPage, BusyText } from '@/components/Skeleton';

async function api(path, opts) {
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json();
}

const FIELD_LABELS = {
  headline: 'হেডলাইন',
  subtext: 'সাবটেক্সট',
  imageUrl: 'ছবির লিংক (URL)',
  ctaText: 'বাটনের লেখা',
  text: 'লেখা',
  price: 'দাম (৳)',
  oldPrice: 'আগের দাম (৳)',
  endsAtMidnight: 'মাঝরাতে অফার শেষ হবে',
  title: 'শিরোনাম',
  buttonText: 'বাটনের লেখা',
  items: 'আইটেমসমূহ (প্রতি লাইনে একটি)',
  steps: 'ধাপসমূহ (প্রতি লাইনে একটি)',
  images: 'ছবির লিংকসমূহ (প্রতি লাইনে একটি)',
  // Phase 11
  badgeText: 'ব্যাজের লেখা (খালি রাখলে ব্যাজ দেখাবে না)',
  mode: 'প্রদর্শন মোড (gallery: grid/carousel · benefits: checklist/icons/trust)',
  countdownHours: 'কাউন্টডাউন (ঘণ্টা — ০ = বন্ধ, যেমন 2.5)',
  countdownLabel: 'কাউন্টডাউনের লেবেল',
  freeDeliveryText: 'ফ্রি ডেলিভারি ব্যানারের লেখা (শুধু ফ্রি ডেলিভারি চালু থাকলেই দেখাবে)',
  problemTitle: 'সমস্যা অংশের শিরোনাম',
  problems: 'সমস্যাসমূহ (প্রতি লাইনে একটি)',
  solutionTitle: 'সমাধান অংশের শিরোনাম',
  solutions: 'সমাধানসমূহ (প্রতি লাইনে একটি)',
  whatsappText: 'WhatsApp বাটনের লেখা',
  callText: 'কল বাটনের লেখা',
  // Phase 18 — code-box
  code: 'HTML / CSS / JS কোড (তিনটাই একসাথে পেস্ট করুন)',
  html: 'HTML (আলাদা করে দিলে)',
  css: 'CSS (আলাদা করে দিলে)',
  js: 'JS (আলাদা করে দিলে)',
  height: 'উচ্চতা (px — ০ রাখলে অটো)',
};

// How a field is edited: explicit by section type + key, else by value shape.
function fieldKind(sectionType, key, value) {
  if (key === 'code' || key === 'html' || key === 'css' || key === 'js') return 'code';
  if (key === 'items' && sectionType === 'reviews') return 'reviews';
  if (key === 'items' && sectionType === 'faq') return 'faq';
  if (typeof value === 'boolean') return 'checkbox';
  if (typeof value === 'number') return 'number';
  if (Array.isArray(value)) {
    const first = value.find((v) => v && typeof v === 'object');
    if (first && 'q' in first) return 'faq';
    if (first && ('name' in first || 'text' in first)) return 'reviews';
    return 'lines';
  }
  return 'text';
}

// Save-time tidy-up: drop blank lines from line-lists, coerce prices.
function cleanSections(sections) {
  return sections.map((s) => {
    const data = { ...(s.data || {}) };
    for (const [k, v] of Object.entries(data)) {
      if (Array.isArray(v) && v.every((x) => typeof x === 'string')) {
        data[k] = v.map((x) => x.trim()).filter(Boolean);
      }
      if (k === 'price' || k === 'oldPrice' || k === 'countdownHours' || k === 'height') data[k] = Number(v) || 0;
    }
    return { ...s, data };
  });
}

function FieldEditor({ sectionType, fieldKey, value, onChange }) {
  const kind = fieldKind(sectionType, fieldKey, value);
  const label = FIELD_LABELS[fieldKey] || fieldKey;
  // Phase 9: image fields can also pick from the media library.
  const [pickerOpen, setPickerOpen] = useState(false);

  if (kind === 'checkbox') {
    return (
      <label className="check-row">
        <input type="checkbox" checked={!!value}
          onChange={(e) => onChange(e.target.checked)} /> {label}
      </label>
    );
  }
  if (kind === 'lines') {
    const lines = Array.isArray(value) ? value : [];
    return (
      <div className="field">
        <label>{label}</label>
        <textarea rows={Math.max(3, lines.length)} value={lines.join('\n')}
          onChange={(e) => onChange(e.target.value.split('\n'))} />
        {fieldKey === 'images' && (
          <>
            <button type="button" className="edit-btn"
              onClick={() => setPickerOpen(true)}>মিডিয়া থেকে বাছুন</button>
            <MediaPicker open={pickerOpen} onClose={() => setPickerOpen(false)}
              onPick={(urls) => onChange([...lines, ...urls])} />
          </>
        )}
      </div>
    );
  }
  if (kind === 'reviews' || kind === 'faq') {
    const items = Array.isArray(value) ? value : [];
    const keys = kind === 'reviews' ? ['name', 'text'] : ['q', 'a'];
    const labels = kind === 'reviews' ? ['ক্রেতার নাম', 'রিভিউ'] : ['প্রশ্ন', 'উত্তর'];
    const setItem = (i, k, v) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
    return (
      <div className="field">
        <label>{kind === 'reviews' ? 'রিভিউসমূহ' : 'প্রশ্নোত্তরসমূহ'}</label>
        {items.map((it, i) => (
          <div key={i} className="picker-row">
            <div className="picker-main">
              <input value={it[keys[0]] || ''} placeholder={labels[0]}
                onChange={(e) => setItem(i, keys[0], e.target.value)} />
              <input value={it[keys[1]] || ''} placeholder={labels[1]} style={{ marginTop: 6 }}
                onChange={(e) => setItem(i, keys[1], e.target.value)} />
            </div>
            <button type="button" className="danger-btn"
              onClick={() => onChange(items.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button type="button" className="edit-btn"
          onClick={() => onChange([...items, { [keys[0]]: '', [keys[1]]: '' }])}>
          + আরেকটি যোগ করুন
        </button>
      </div>
    );
  }
  if (kind === 'code') {
    return (
      <div className="field">
        <label>{label}</label>
        <textarea className="code-input" rows={fieldKey === 'code' ? 14 : 6}
          spellCheck={false} value={value ?? ''}
          placeholder={'<div>...</div>\n<style>...</style>\n<script>...</script>'}
          onChange={(e) => onChange(e.target.value)} />
        {fieldKey === 'code' && (
          <p className="settings-note">
            পুরো HTML ডকুমেন্ট (&lt;!DOCTYPE html&gt;…) পেস্ট করলেও চলবে। কোডটি
            আলাদা নিরাপদ ফ্রেমে (sandbox iframe) রেন্ডার হয় — মূল পেজের কোনো ক্ষতি
            করতে পারবে না। সেভ করলেই লাইভ পেজে দেখা যাবে।
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="field">
      <label>{label}</label>
      <input type={kind === 'number' ? 'number' : 'text'} value={value ?? ''}
        onChange={(e) => onChange(kind === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />
      {fieldKey === 'imageUrl' && kind === 'text' && (
        <>
          <button type="button" className="edit-btn"
            onClick={() => setPickerOpen(true)}>মিডিয়া থেকে বাছুন</button>
          <MediaPicker open={pickerOpen} onClose={() => setPickerOpen(false)}
            onPick={(urls) => { if (urls[0]) onChange(urls[0]); }} />
        </>
      )}
    </div>
  );
}

// Phase 7: connect this page's own custom domain (one per page).
// Attach → 'pending' + the exact DNS records to set → যাচাই করুন runs
// the server-side DNS check and flips it to 'active'.
function DomainCard({ pageId, initial }) {
  const [cd, setCd] = useState(initial || null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [vercelAuto, setVercelAuto] = useState(true);

  async function attach(e) {
    e.preventDefault();
    setBusy(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/domains', {
      method: 'POST', body: JSON.stringify({ pageId, domain: input }),
    });
    setBusy(false);
    if (data.error) return setErrMsg(data.error);
    setCd(data.customDomain);
    setVercelAuto(!!data.vercelAutoAttach);
    setInput('');
    setMsg('ডোমেইন যোগ হয়েছে। এখন নিচের DNS রেকর্ডগুলো আপনার ডোমেইনের রেজিস্ট্রারে বসান, তারপর "যাচাই করুন" চাপুন।');
  }
  async function verify() {
    setBusy(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/domains', {
      method: 'PATCH', body: JSON.stringify({ pageId }),
    });
    setBusy(false);
    if (data.error) return setErrMsg(data.error);
    setCd(data.customDomain);
    setVercelAuto(!!data.vercelAutoAttach);
    setMsg(data.message || '');
  }
  async function removeDomain() {
    if (!confirm('কাস্টম ডোমেইনটি সরিয়ে ফেলবেন? এরপর ডোমেইনটিতে পেজ আর খুলবে না।')) return;
    setBusy(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/domains', {
      method: 'DELETE', body: JSON.stringify({ pageId }),
    });
    setBusy(false);
    if (data.error) return setErrMsg(data.error);
    setCd(null);
    setMsg('কাস্টম ডোমেইন সরানো হয়েছে।');
  }

  const instructions = cd ? dnsInstructionsFor(cd.hostname) : null;
  return (
    <div className="settings-group">
      <h2 className="section-title">কাস্টম ডোমেইন</h2>
      {!cd ? (
        <form onSubmit={attach}>
          <p className="settings-note">
            নিজের কেনা ডোমেইনে এই পেজটি চালান — যেমন yourshop.com। ফ্রি সাবডোমেইন
            (নাম.funnelbd.com) আগের মতোই থাকবে।
          </p>
          <div className="field">
            <label>আপনার ডোমেইন</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input value={input} onChange={(e) => setInput(e.target.value)}
                placeholder="yourshop.com" style={{ flex: 1, minWidth: 200 }} />
              <button className="cta-btn add-btn" type="submit" disabled={busy || !input.trim()}>
                {busy ? <BusyText>যোগ হচ্ছে…</BusyText> : 'ডোমেইন যোগ করুন'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <>
          <p style={{ marginTop: 0 }}>
            <b>{cd.hostname}</b>{' '}
            {cd.status === 'active'
              ? <span className="active-badge on">সক্রিয়</span>
              : <span className="active-badge off">অপেক্ষমাণ — DNS যাচাই বাকি</span>}
          </p>
          <p className="settings-note">
            আপনার ডোমেইনের রেজিস্ট্রারে (যেখান থেকে ডোমেইন কিনেছেন) এই DNS রেকর্ডগুলো বসান:
          </p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>টাইপ</th><th>নাম (Name)</th><th>মান (Value)</th><th></th></tr></thead>
              <tbody>
                {instructions.records.map((r, i) => (
                  <tr key={i}><td><b>{r.type}</b></td><td>{r.name}</td><td>{r.value}</td><td className="muted">{r.note}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {!vercelAuto && (
            <p className="settings-note">
              নোট: DNS বসানোর পর ডোমেইনটি সার্ভারে চালু হতে কিছুটা সময় লাগতে পারে —
              দেরি হলে সাপোর্টে জানান।
            </p>
          )}
          {cd.lastCheckedAt && (
            <p className="muted">সর্বশেষ যাচাই: {new Date(cd.lastCheckedAt).toLocaleString('bn-BD')}</p>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="cta-btn add-btn" onClick={verify} disabled={busy}>
              {busy ? <BusyText>যাচাই হচ্ছে…</BusyText> : 'যাচাই করুন'}
            </button>
            {cd.status === 'active' && (
              <a className="edit-btn" href={`https://${cd.hostname}`} target="_blank" rel="noreferrer">ডোমেইনে দেখুন ↗</a>
            )}
            <button type="button" className="danger-btn" onClick={removeDomain} disabled={busy}>ডোমেইন সরান</button>
          </div>
        </>
      )}
      {msg && <p className="save-ok">{msg}</p>}
      {errMsg && <p className="form-error">{errMsg}</p>}
    </div>
  );
}

// Phase 9: attach products to this page (the demo's page_products
// model). When the attach list is non-empty the public page sells
// ONLY the attached products and the order form lets the customer
// pick among them; when it is empty the page falls back to the
// legacy single product. Order here = display order.
function AttachCard({ products, attached, onChange }) {
  const attachedProducts = attached
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean);
  const unattached = products.filter((p) => !attached.includes(p.id));

  function move(i, dir) {
    const next = [...attached];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }

  return (
    <div className="settings-group">
      <h2 className="section-title">পেজে সংযুক্ত প্রোডাক্ট</h2>
      <p className="settings-note">
        এখানে প্রোডাক্ট সংযুক্ত করলে পাবলিক পেজে শুধু এই প্রোডাক্টগুলোই দেখা যাবে এবং
        কাস্টমার অর্ডার ফর্মে এগুলোর মধ্য থেকে বেছে নিতে পারবে। তালিকা খালি রাখলে
        পেজের একক প্রোডাক্টটিই (থাকলে) বিক্রি হবে। পরিবর্তন "সেভ করুন" বাটনে সেভ হয়।
      </p>
      {attachedProducts.length === 0 && (
        <p className="muted">এখনো কোনো প্রোডাক্ট সংযুক্ত নেই — পেজটি একক প্রোডাক্ট মোডে আছে।</p>
      )}
      {attachedProducts.map((p, i) => (
        <div key={p.id} className="picker-row">
          {(p.images?.[0] || p.imageUrl)
            ? <img src={p.images?.[0] || p.imageUrl} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 8 }} />
            : null}
          <span className="picker-main">
            <b>{p.name}</b> <span className="muted">— ৳{p.price}</span>
            {p.status === 'hidden' && <span className="active-badge off">লুকানো — পেজে দেখা যাবে না</span>}
          </span>
          <span className="picker-sort">
            <button type="button" className="edit-btn" title="উপরে নিন" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="edit-btn" title="নিচে নিন" disabled={i === attachedProducts.length - 1} onClick={() => move(i, 1)}>↓</button>
          </span>
          <button type="button" className="danger-btn" onClick={() => onChange(attached.filter((x) => x !== p.id))}>সরান</button>
        </div>
      ))}
      {unattached.length > 0 && (
        <div className="field">
          <label>প্রোডাক্ট সংযুক্ত করুন</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select id="attach-product-select" defaultValue="" style={{ flex: 1, minWidth: 200 }}>
              <option value="">— প্রোডাক্ট বাছুন —</option>
              {unattached.map((p) => <option key={p.id} value={p.id}>{p.name} — ৳{p.price}</option>)}
            </select>
            <button type="button" className="edit-btn" onClick={() => {
              const sel = document.getElementById('attach-product-select');
              if (sel && sel.value) { onChange([...attached, sel.value]); sel.value = ''; }
            }}>＋ সংযুক্ত করুন</button>
          </div>
        </div>
      )}
      {products.length === 0 && (
        <p className="muted">আগে <a href="/dashboard/products">প্রোডাক্ট পেজ</a> থেকে প্রোডাক্ট যোগ করুন।</p>
      )}
    </div>
  );
}

// Phase 10: per-page checkout delivery settings — area charges +
// the free-delivery rule (the demo's PageForm delivery tab). Works
// on the storable shape { inside, outside, freeDelivery }; the
// main save button persists it with everything else (PATCH
// /api/me/pages validates it server-side via lib/checkout.js).
function DeliveryCard({ products, delivery, onChange }) {
  const fd = delivery.freeDelivery || { enabled: false, type: 'qty', threshold: 0, productIds: [] };
  const setFd = (patch) => onChange({ ...delivery, freeDelivery: { ...fd, ...patch } });
  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : 0;
  };
  function toggleFreeProduct(id, on) {
    const ids = new Set(fd.productIds || []);
    if (on) ids.add(id); else ids.delete(id);
    setFd({ productIds: [...ids] });
  }
  return (
    <div className="settings-group">
      <h2 className="section-title">ডেলিভারি ও চেকআউট</h2>
      <p className="settings-note">
        এই পেজের চেকআউটে ডেলিভারি চার্জ এখান থেকেই যাবে। পরিবর্তন
        "সেভ করুন" বাটনে সেভ হয়।
      </p>
      <div className="form-grid">
        <div className="field">
          <label>ঢাকার ভিতরে চার্জ (৳)</label>
          <input type="number" min="0" value={delivery.inside}
            onChange={(e) => onChange({ ...delivery, inside: num(e.target.value) })} />
        </div>
        <div className="field">
          <label>ঢাকার বাইরে চার্জ (৳)</label>
          <input type="number" min="0" value={delivery.outside}
            onChange={(e) => onChange({ ...delivery, outside: num(e.target.value) })} />
        </div>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={!!fd.enabled}
          onChange={(e) => setFd({ enabled: e.target.checked })} />
        ফ্রি ডেলিভারি অফার চালু করুন
      </label>
      {fd.enabled && (
        <>
          <div className="form-grid">
            <div className="field">
              <label>ফ্রি ডেলিভারির ধরন</label>
              <select value={fd.type} onChange={(e) => setFd({ type: e.target.value })}>
                <option value="qty">পরিমাণ অনুযায়ী (কয়টি প্রোডাক্ট)</option>
                <option value="amount">টাকার পরিমাণ অনুযায়ী (সাবটোটাল)</option>
                <option value="product">নির্দিষ্ট প্রোডাক্ট কিনলে</option>
              </select>
            </div>
            {fd.type !== 'product' && (
              <div className="field">
                <label>{fd.type === 'amount' ? 'কমপক্ষে কত টাকার অর্ডার (৳)' : 'কমপক্ষে কয়টি প্রোডাক্ট'}</label>
                <input type="number" min="0" value={fd.threshold}
                  onChange={(e) => setFd({ threshold: num(e.target.value) })} />
              </div>
            )}
          </div>
          {fd.type === 'product' && (
            <div className="field">
              <label>যে প্রোডাক্টগুলোতে ফ্রি ডেলিভারি</label>
              {products.length === 0 && <p className="muted">আগে প্রোডাক্ট যোগ করুন।</p>}
              {products.map((p) => (
                <label key={p.id} className="check-row">
                  <input type="checkbox"
                    checked={(fd.productIds || []).includes(p.id)}
                    onChange={(e) => toggleFreeProduct(p.id, e.target.checked)} />
                  {p.name} — ৳{p.price}
                </label>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Phase 17: per-page design — Bangla font, order-button style and
// animation. Stored on the page (design jsonb) and applied to every
// order CTA + sticky button + checkout submit on the storefront.
function DesignCard({ design, onChange }) {
  const set = (patch) => onChange(cleanPageDesign({ ...design, ...patch }));
  const font = PAGE_FONTS.find((f) => f.id === design.font) || PAGE_FONTS[0];
  return (
    <div className="settings-group">
      {/* Load every offered font here so the previews render truly. */}
      <link href={googleFontsHref()} rel="stylesheet" />
      <h2 className="section-title">পেজের ডিজাইন (ফন্ট ও অর্ডার বাটন)</h2>
      <div className="field">
        <label htmlFor="page-font">পেজের ফন্ট</label>
        <select id="page-font" value={design.font}
          onChange={(e) => set({ font: e.target.value })}>
          {PAGE_FONTS.map((f) => (
            <option key={f.id} value={f.id}>{f.label}</option>
          ))}
        </select>
        <p className="settings-note" style={{ fontFamily: font.family, fontSize: 19 }}>
          নমুনা: ক্যাশ অন ডেলিভারি সারা দেশে — আজই অর্ডার করুন
        </p>
      </div>
      <div className="field">
        <label>অর্ডার বাটনের স্টাইল</label>
        <div className="theme-toggle" role="group" aria-label="অর্ডার বাটনের স্টাইল">
          {BUTTON_STYLES.map((st) => (
            <button key={st.id} type="button"
              className={`theme-option${design.buttonStyle === st.id ? ' active' : ''}`}
              aria-pressed={design.buttonStyle === st.id}
              title={st.description}
              onClick={() => set({ buttonStyle: st.id })}>
              {st.label}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>বাটনের অ্যানিমেশন</label>
        <div className="theme-toggle" role="group" aria-label="বাটনের অ্যানিমেশন">
          {BUTTON_ANIMATIONS.map((an) => (
            <button key={an.id} type="button"
              className={`theme-option${design.buttonAnimation === an.id ? ' active' : ''}`}
              aria-pressed={design.buttonAnimation === an.id}
              title={an.description}
              onClick={() => set({ buttonAnimation: an.id })}>
              {an.label}
            </button>
          ))}
        </div>
        <p className="settings-note">
          ফন্ট, বাটনের স্টাইল ও অ্যানিমেশন পেজের সব অর্ডার বাটনে একসাথে প্রযোজ্য হবে।
          পরিবর্তন &quot;সেভ করুন&quot; বাটনে সেভ হয়।
        </p>
      </div>
    </div>
  );
}

// Phase 18: "+ এখানে সেকশন যোগ করুন" bar shown above the first
// section, between every pair and below the last — a section can be
// added at ANY position, not only at the bottom. Tapping it opens a
// picker grid of every section type (code-box included).
function InsertBar({ open, onToggle, onPick }) {
  return (
    <div className="insert-bar">
      <button type="button" className="insert-btn" aria-expanded={open} onClick={onToggle}>
        {open ? '✕ বন্ধ করুন' : '＋ এখানে সেকশন যোগ করুন'}
      </button>
      {open && (
        <div className="insert-picker" role="menu" aria-label="সেকশনের ধরন বাছুন">
          {SECTION_TYPES.map((t) => (
            <button key={t} type="button" role="menuitem"
              className={`insert-option${t === 'codeBox' ? ' code' : ''}`}
              onClick={() => onPick(t)}>
              <b>{SECTIONS[t].name}</b>
              {t === 'codeBox' && <span>নিজের HTML/CSS/JS পেস্ট করুন</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const TABS = [
  { id: 'general', label: 'সাধারণ' },
  { id: 'products', label: 'প্রোডাক্ট' },
  { id: 'delivery', label: 'ডেলিভারি' },
  { id: 'domain', label: 'ডোমেইন' },
  { id: 'sections', label: 'সেকশন' },
];

export default function EditPage({ params }) {
  const { id } = use(params);
  const [page, setPage] = useState(undefined); // undefined = loading, null = not found
  const [product, setProduct] = useState(null);
  const [products, setProducts] = useState([]);
  const [attached, setAttached] = useState([]);
  const [delivery, setDelivery] = useState(null);
  const [design, setDesign] = useState(() => cleanPageDesign(null));
  const [title, setTitle] = useState('');
  const [sections, setSections] = useState([]);
  const [insertAt, setInsertAt] = useState(null); // index whose picker is open
  const [expanded, setExpanded] = useState(null); // null = default (first open)
  const [dragFrom, setDragFrom] = useState(null);
  // Ref mirror: drop can fire before React re-renders the dragstart
  // state (fast drags), so the drop handler reads the ref.
  const dragFromRef = useRef(null);
  const setDrag = (i) => { dragFromRef.current = i; setDragFrom(i); };
  const [dragOver, setDragOver] = useState(null);
  const [tab, setTab] = useState('general');
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('tab');
    if (wanted && TABS.some((t) => t.id === wanted)) setTab(wanted);
  }, []);

  useEffect(() => {
    (async () => {
      // Phase 17 perf: pages + products in parallel (was a serial
      // waterfall — products waited for pages to resolve).
      const [p, pr] = await Promise.all([
        api('/api/me/pages'),
        api('/api/me/products'),
      ]);
      const found = (p.pages || []).find((x) => x.id === id) || null;
      setPage(found);
      if (found) {
        setTitle(found.title || '');
        setSections(found.sections || []);
        setAttached(Array.isArray(found.productIds) ? found.productIds : []);
        setDesign(cleanPageDesign(found.design));
        const eff = getPageDelivery(found);
        setDelivery({
          inside: eff.areas[0].charge, outside: eff.areas[1].charge,
          freeDelivery: eff.freeDelivery,
        });
        const all = pr.products || [];
        setProducts(all);
        // Section defaults come from the first attached product,
        // else the legacy single product.
        const firstId = (found.productIds && found.productIds[0]) || found.productId;
        setProduct(all.find((x) => x.id === firstId) || null);
      }
    })();
  }, [id]);

  const updateField = (i, key, value) =>
    setSections((prev) => setSectionData(prev, i, { ...(prev[i]?.data || {}), [key]: value }));

  const isExpanded = (i) => (expanded === null ? i === 0 : expanded.includes(i));
  const toggleExpanded = (i) => setExpanded((prev) => {
    const cur = prev === null ? [0] : prev;
    return cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i];
  });
  // Keep the open editors attached to their sections across insert /
  // remove / reorder by remapping indices through the same operation.
  const remapExpanded = (fn) => setExpanded((prev) => {
    const cur = prev === null ? [0] : prev;
    return [...new Set(cur.map(fn).filter((x) => x !== null && x !== undefined))];
  });
  function pickInsert(index, type) {
    setSections((p) => insertSection(p, type, index, product));
    remapExpanded((x) => (x >= index ? x + 1 : x));
    setExpanded((prev) => [...new Set([...(prev === null ? [0] : prev), index])]);
    setInsertAt(null);
  }
  function dropOn(index) {
    const from = dragFromRef.current;
    if (from === null || from === index) { setDrag(null); setDragOver(null); return; }
    setSections((p) => reorderSection(p, from, index));
    remapExpanded((x) => {
      if (x === from) return index;
      if (from < index && x > from && x <= index) return x - 1;
      if (from > index && x >= index && x < from) return x + 1;
      return x;
    });
    setDrag(null); setDragOver(null);
  }

  async function save() {
    setSaving(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/pages', {
      method: 'PATCH',
      body: JSON.stringify({
        id, title: title.trim(), sections: cleanSections(sections), productIds: attached,
        delivery, design,
      }),
    });
    setSaving(false);
    if (data.page) {
      setSections(data.page.sections || []);
      setTitle(data.page.title || '');
      setAttached(Array.isArray(data.page.productIds) ? data.page.productIds : []);
      setDesign(cleanPageDesign(data.page.design));
      const eff = getPageDelivery(data.page);
      setDelivery({
        inside: eff.areas[0].charge, outside: eff.areas[1].charge,
        freeDelivery: eff.freeDelivery,
      });
      setMsg('সেভ হয়েছে — পাবলিক পেজে এখনই দেখা যাচ্ছে।');
      setPreviewKey((k) => k + 1);
    } else {
      setErrMsg(data.error || 'সেভ করা যায়নি। আবার চেষ্টা করুন।');
    }
  }

  if (page === undefined) return <SkeletonPage />;
  if (page === null) {
    return (
      <>
        <div className="page-head">
          <h1 className="page-title">পেজ পাওয়া যায়নি</h1>
        </div>
        <p className="admin-empty">এই পেজটি নেই, অথবা এটি আপনার অ্যাকাউন্টের নয়।</p>
        <Link href="/dashboard/pages" className="dash-btn alt">← পেজের তালিকায় ফিরুন</Link>
      </>
    );
  }

  const templateName = TEMPLATES.find((t) => t.id === page.templateId)?.name || page.templateId || '—';
  const saveButton = (
    <button type="button" className="cta-btn add-btn" onClick={save} disabled={saving}>
      {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : 'সেভ করুন'}
    </button>
  );

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">পেজ এডিটর</h1>
        <Link className="dash-btn alt" href="/dashboard/pages">← আমার পেজ</Link>
        {saveButton}
      </div>
      {msg && <p className="save-ok">{msg}</p>}
      {errMsg && <p className="form-error">{errMsg}</p>}

      <div className="pageform-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`pageform-tab${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="editor-layout">
        <div>
          {tab === 'general' && (
            <div className="settings-group">
              <h2 className="section-title">সাধারণ তথ্য</h2>
              <div className="field">
                <label>পেজের টাইটেল</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <p className="settings-note">
                লাইভ লিংক:{' '}
                <a className="page-tag" href={`/s/${page.slug}`} target="_blank" rel="noreferrer">/s/{page.slug}</a>
                {page.customDomain && (
                  <>
                    {' '}
                    <span className={`active-badge ${page.customDomain.status === 'active' ? 'on' : 'off'}`}>
                      {page.customDomain.hostname} — {page.customDomain.status === 'active' ? 'সক্রিয়' : 'অপেক্ষমাণ'}
                    </span>
                  </>
                )}
              </p>
              <p className="muted">টেমপ্লেট: {templateName} · {sections.length}টি সেকশন</p>
              <p className="settings-note">
                টাইটেল বদলালে উপরের &quot;সেভ করুন&quot; বাটনে সেভ করুন। প্রোডাক্ট,
                ডেলিভারি, ডোমেইন আর সেকশন উপরের ট্যাবগুলোতে আছে।
              </p>
            </div>
          )}

          {tab === 'general' && (
            <DesignCard design={design} onChange={setDesign} />
          )}

          {tab === 'products' && (
            <AttachCard products={products} attached={attached} onChange={setAttached} />
          )}

          {tab === 'delivery' && delivery && (
            <DeliveryCard products={products} delivery={delivery} onChange={setDelivery} />
          )}

          {/* DomainCard stays mounted (hidden off-tab) so an attach/
              verify done this session isn't lost to the stale
              page.customDomain prop when switching tabs. */}
          <div hidden={tab !== 'domain'}>
            <DomainCard pageId={page.id} initial={page.customDomain || null} />
          </div>

          {tab === 'sections' && (
            <>
              <p className="settings-note">
                সেকশন টেনে (⠿ হ্যান্ডল ধরে) উপরে-নিচে সরান, অথবা ↑ ↓ বাটন
                ব্যবহার করুন। সুইচ বন্ধ করলে সেকশনটি পেজে দেখা যাবে না।
                যেকোনো জায়গায় নতুন সেকশন যোগ করা যাবে — কাস্টম কোড বক্সসহ।
                সব বদল &quot;সেভ করুন&quot; বাটনে সেভ হয়।
              </p>
              <InsertBar open={insertAt === 0}
                onToggle={() => setInsertAt(insertAt === 0 ? null : 0)}
                onPick={(t) => pickInsert(0, t)} />
              {sections.map((s, i) => (
                <div key={i}>
                  <div
                    className={`settings-group sec-card${s.hidden ? ' sec-off' : ''}${dragOver === i && dragFrom !== null && dragFrom !== i ? ' drag-over' : ''}${dragFrom === i ? ' dragging' : ''}`}
                    onDragOver={(e) => { if (dragFromRef.current !== null) { e.preventDefault(); setDragOver(i); } }}
                    onDrop={(e) => { e.preventDefault(); dropOn(i); }}
                  >
                    <div className="sec-head">
                      <span className="drag-handle" draggable
                        title="টেনে সরান (drag & drop)"
                        aria-label="টেনে সরান"
                        onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch {} }}
                        onDragEnd={() => { setDrag(null); setDragOver(null); }}>⠿</span>
                      <b>{i + 1}. {SECTIONS[s.type]?.name || s.type}</b>
                      {s.hidden && <span className="active-badge off">বন্ধ আছে</span>}
                      <span className="sec-actions">
                        <button type="button" className="edit-btn" title="উপরে নিন" aria-label="উপরে নিন"
                          disabled={i === 0} onClick={() => setSections((p) => moveSection(p, i, -1))}>↑</button>
                        <button type="button" className="edit-btn" title="নিচে নিন" aria-label="নিচে নিন"
                          disabled={i === sections.length - 1} onClick={() => setSections((p) => moveSection(p, i, 1))}>↓</button>
                        <label className="sec-toggle" title={s.hidden ? 'চালু করুন' : 'বন্ধ করুন'}>
                          <input type="checkbox" checked={!s.hidden}
                            aria-label={`${SECTIONS[s.type]?.name || s.type} চালু/বন্ধ`}
                            onChange={() => setSections((p) => toggleSectionHidden(p, i))} />
                          <span className="sec-toggle-track" aria-hidden="true" />
                          <span className="sec-toggle-label">{s.hidden ? 'বন্ধ' : 'চালু'}</span>
                        </label>
                        <button type="button" className="edit-btn" aria-expanded={isExpanded(i)}
                          onClick={() => toggleExpanded(i)}>
                          {isExpanded(i) ? 'বন্ধ করুন' : 'এডিট করুন'}
                        </button>
                        <button type="button" className="danger-btn"
                          onClick={() => {
                            if (!confirm('এই সেকশনটি মুছে ফেলবেন?')) return;
                            setSections((p) => removeSection(p, i));
                            remapExpanded((x) => (x === i ? null : x > i ? x - 1 : x));
                          }}>
                          মুছুন
                        </button>
                      </span>
                    </div>
                    {isExpanded(i) && Object.entries(s.data || {})
                      // Code-box: one combined box is the main field;
                      // the split html/css/js fields only show when
                      // they actually carry something.
                      .filter(([key, value]) => !(s.type === 'codeBox'
                        && ['html', 'css', 'js'].includes(key) && !String(value || '').trim()))
                      .map(([key, value]) => (
                        <FieldEditor key={key} sectionType={s.type} fieldKey={key} value={value}
                          onChange={(v) => updateField(i, key, v)} />
                      ))}
                  </div>
                  <InsertBar open={insertAt === i + 1}
                    onToggle={() => setInsertAt(insertAt === i + 1 ? null : i + 1)}
                    onPick={(t) => pickInsert(i + 1, t)} />
                </div>
              ))}
              {sections.length === 0 && (
                <p className="admin-empty">কোনো সেকশন নেই — উপরের বাটনে প্রথম সেকশনটি যোগ করুন।</p>
              )}
            </>
          )}
        </div>

        <div className="editor-preview">
          <div className="settings-group">
            <div className="sec-head">
              <b>লাইভ প্রিভিউ</b>
              <span className="sec-actions">
                <button type="button" className="edit-btn" onClick={() => setPreviewKey((k) => k + 1)}>↻ রিফ্রেশ</button>
                <a className="edit-btn" href={`/s/${page.slug}`} target="_blank" rel="noreferrer">নতুন ট্যাবে ↗</a>
              </span>
            </div>
            <iframe key={previewKey} src={`/s/${page.slug}`} title="পেজ প্রিভিউ" />
            <p className="settings-note">
              প্রিভিউতে সেভ করা অবস্থাটাই দেখা যায় — বদল করে সেভ করলেই এখানে আপডেট হবে।
            </p>
          </div>
        </div>
      </div>

      {/* Phase 18: always-visible Save bar (the owner could not find
          Save) — sticky at the bottom on desktop and mobile alike. */}
      <div className="editor-savebar">
        <span className="editor-savebar-note">
          {msg || errMsg || 'বদল করে Save করুন — সাথে সাথে লাইভ পেজে দেখা যাবে।'}
        </span>
        <button type="button" className="cta-btn add-btn editor-save-btn" onClick={save} disabled={saving}>
          {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : '✓ Save করুন'}
        </button>
      </div>
    </>
  );
}
