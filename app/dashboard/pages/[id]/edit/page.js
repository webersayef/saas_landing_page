'use client';
// Visual page editor: tabbed (সাধারণ / প্রোডাক্ট / ডেলিভারি / ডোমেইন /
// সেকশন) grouping of the existing cards, with the live preview iframe
// kept alongside regardless of tab. Section list operations come from
// lib/page-sections.js (shared with the API's server-side sanitiser);
// saving goes through PATCH /api/me/pages, which is tenant-scoped —
// only the owner can save.
import { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SECTIONS, SECTION_TYPES, TEMPLATES, getTheme } from '@/lib/templates';
import {
  insertSection, removeSection, moveSection, reorderSection,
  toggleSectionHidden, setSectionData,
} from '@/lib/page-sections';
import { getPageDelivery } from '@/lib/checkout';
import { orderableProducts, publicProduct } from '@/lib/products';
import SectionRenderer from '@/components/SectionRenderer';
import PageShell from '@/components/PageShell';
import { cleanPageDesign } from '@/lib/page-design';
import DomainCard from '@/components/DomainCard';
import PageDesignCard from '@/components/PageDesignCard';
import MediaPicker from '@/components/MediaPicker';
import { SkeletonPage, BusyText } from '@/components/Skeleton';
import {
  DESIGN_CATEGORIES, libraryDesigns, getDesign, newDesignSection,
} from '@/lib/design-library';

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
      <label className="check-row field-wide">
        <input type="checkbox" checked={!!value}
          onChange={(e) => onChange(e.target.checked)} /> {label}
      </label>
    );
  }
  if (kind === 'lines') {
    const lines = Array.isArray(value) ? value : [];
    return (
      <div className="field field-wide">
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
      <div className="field field-wide">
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
      <div className="field field-wide">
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

// added at ANY position, not only at the bottom. Tapping it opens a
// picker grid of every section type (code-box included).

// Phase 25 — editable fields of an owner design section, generated
// from the design's field schema + section colour override.
function DesignFieldsEditor({ data, onChange }) {
  const design = getDesign(data?.designId);
  const [pickerFor, setPickerFor] = useState(null);
  if (!design) return <p className="settings-note">ডিজাইনটি পাওয়া যাচ্ছে না।</p>;
  const fields = data.fields || {};
  const setField = (key, v) => onChange({ ...data, fields: { ...fields, [key]: v } });
  return (
    <div className="sec-fields">
      <div className="field">
        <label>সেকশনের কালার (থিম কালার বদলাতে সাধারণ ট্যাবে যান)</label>
        <div className="color-row">
          <input type="color" value={data.color || design.accent}
            onChange={(e) => onChange({ ...data, color: e.target.value })} />
          <span>{data.color ? data.color : 'পেজের থিম কালার'}</span>
          {data.color && (
            <button type="button" className="edit-btn"
              onClick={() => onChange({ ...data, color: '' })}>থিমে ফিরুন</button>
          )}
        </div>
      </div>
      {design.fields.map((f) => (
        <div key={f.key} className={`field${f.kind === 'textarea' ? ' field-wide' : ''}`}>
          <label>{f.label}</label>
          {f.kind === 'textarea' ? (
            <textarea rows={3} value={fields[f.key] ?? f.default}
              onChange={(e) => setField(f.key, e.target.value)} />
          ) : f.kind === 'image' ? (
            <>
              {(fields[f.key] ?? f.default) && (
                <img src={String(fields[f.key] ?? f.default).replace(/^\/template-assets\//, '/api/img/template-assets/')} alt="" className="design-field-img" />
              )}
              <input value={fields[f.key] ?? f.default}
                onChange={(e) => setField(f.key, e.target.value)} />
              <button type="button" className="edit-btn"
                onClick={() => setPickerFor(f.key)}>মিডিয়া থেকে বাছুন</button>
              <MediaPicker open={pickerFor === f.key} onClose={() => setPickerFor(null)}
                onPick={(urls) => { if (urls[0]) setField(f.key, urls[0]); }} />
            </>
          ) : (
            <input value={fields[f.key] ?? f.default}
              onChange={(e) => setField(f.key, e.target.value)} />
          )}
        </div>
      ))}
    </div>
  );
}


// Phase 28 — Elementor-style element panel: clicking any text/image
// in the live preview selects that exact field; this panel (top of
// the সেকশন tab) edits its content and, on the স্টাইল tab, its
// colour / font size / weight / alignment / background. Styles are
// stored in section.data.styles[fieldKey] and render identically on
// the storefront and in the preview.
function StyleControls({ style, isImage, onChange }) {
  const st = style || {};
  const set = (patch) => {
    const next = { ...st, ...patch };
    for (const k of Object.keys(next)) if (next[k] === '' || next[k] == null) delete next[k];
    onChange(next);
  };
  const colorRow = (label, key, fallback) => (
    <div className="field">
      <label>{label}</label>
      <div className="color-row">
        <input type="color" value={st[key] || fallback}
          onChange={(e) => set({ [key]: e.target.value })} />
        <span>{st[key] || 'ডিফল্ট'}</span>
        {st[key] && (
          <button type="button" className="edit-btn"
            onClick={() => set({ [key]: '' })}>রিসেট</button>
        )}
      </div>
    </div>
  );
  return (
    <div className="sec-fields">
      {!isImage && colorRow('লেখার কালার', 'color', '#111111')}
      {colorRow('ব্যাকগ্রাউন্ড কালার', 'bg', '#ffffff')}
      {!isImage && (
        <>
          <div className="field">
            <label>ফন্ট সাইজ {st.fontSize ? `(${st.fontSize}px)` : '(ডিফল্ট)'}</label>
            <div className="style-size-row">
              <input type="range" min="10" max="80" step="1"
                value={st.fontSize || 18}
                onChange={(e) => set({ fontSize: Number(e.target.value) })} />
              <input type="number" min="10" max="80" value={st.fontSize || ''}
                placeholder="px"
                onChange={(e) => set({ fontSize: e.target.value === '' ? '' : Number(e.target.value) })} />
              {st.fontSize && (
                <button type="button" className="edit-btn"
                  onClick={() => set({ fontSize: '' })}>রিসেট</button>
              )}
            </div>
          </div>
          <div className="field">
            <label>ফন্ট ওজন</label>
            <select value={st.fontWeight || ''}
              onChange={(e) => set({ fontWeight: e.target.value === '' ? '' : Number(e.target.value) })}>
              <option value="">ডিফল্ট</option>
              <option value="400">সাধারণ (400)</option>
              <option value="600">সেমি-বোল্ড (600)</option>
              <option value="700">বোল্ড (700)</option>
              <option value="800">এক্সট্রা বোল্ড (800)</option>
            </select>
          </div>
          <div className="field">
            <label>অ্যালাইনমেন্ট</label>
            <div className="style-align-row" role="group" aria-label="অ্যালাইনমেন্ট">
              {[['left', 'বামে'], ['center', 'মাঝে'], ['right', 'ডানে']].map(([v, label]) => (
                <button key={v} type="button" aria-pressed={st.align === v}
                  className={`edit-btn${st.align === v ? ' on' : ''}`}
                  onClick={() => set({ align: st.align === v ? '' : v })}>{label}</button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function ElementPanel({ section, sectionIndex, fieldKey, panelTab, setPanelTab,
  onFieldChange, onStyleChange, onClose, panelRef }) {
  const isDesign = section.type === 'design';
  const design = isDesign ? getDesign(section.data?.designId) : null;
  const designField = design?.fields.find((f) => f.key === fieldKey) || null;
  const label = designField?.label || FIELD_LABELS[fieldKey] || fieldKey || 'সেকশন';
  const isImage = designField?.kind === 'image'
    || fieldKey === 'imageUrl' || fieldKey === 'images';
  const secName = isDesign
    ? (design?.name || 'ডিজাইন সেকশন')
    : (SECTIONS[section.type]?.name || section.type);
  return (
    <div className="settings-group element-panel" ref={panelRef}>
      <div className="sec-head">
        <b>{fieldKey ? label : secName}</b>
        <span className="muted">সেকশন {sectionIndex + 1} · {secName}</span>
        <span className="sec-actions">
          <button type="button" className="edit-btn" onClick={onClose}
            aria-label="প্যানেল বন্ধ করুন">✕</button>
        </span>
      </div>
      {fieldKey ? (
        <>
          <div className="element-panel-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={panelTab === 'content'}
              className={panelTab === 'content' ? 'on' : ''}
              onClick={() => setPanelTab('content')}>কনটেন্ট</button>
            <button type="button" role="tab" aria-selected={panelTab === 'style'}
              className={panelTab === 'style' ? 'on' : ''}
              onClick={() => setPanelTab('style')}>স্টাইল</button>
          </div>
          {panelTab === 'content' ? (
            <div className="element-panel-body" data-panel-content>
              {isDesign && designField ? (
                <div className="field field-wide">
                  <label>{designField.label}</label>
                  {designField.kind === 'textarea' ? (
                    <textarea rows={3}
                      value={section.data.fields?.[fieldKey] ?? designField.default}
                      onChange={(e) => onFieldChange(e.target.value)} />
                  ) : (
                    <input value={section.data.fields?.[fieldKey] ?? designField.default}
                      onChange={(e) => onFieldChange(e.target.value)} />
                  )}
                </div>
              ) : (
                <div className="sec-fields">
                  <FieldEditor sectionType={section.type} fieldKey={fieldKey}
                    value={section.data?.[fieldKey]}
                    onChange={onFieldChange} />
                </div>
              )}
            </div>
          ) : (
            <div className="element-panel-body">
              <StyleControls style={section.data?.styles?.[fieldKey]}
                isImage={isImage} onChange={onStyleChange} />
            </div>
          )}
        </>
      ) : (
        <p className="settings-note">
          প্রিভিউতে যেকোনো লেখা বা ছবিতে ক্লিক করুন — সেই অংশটাই এখানে এডিট করা যাবে।
        </p>
      )}
    </div>
  );
}

// Phase 25 — Elementor-style section library: category tabs, each
// design with a visible preview thumbnail, click to import here.
function SectionLibraryModal({ onClose, onPick }) {
  const [cat, setCat] = useState(DESIGN_CATEGORIES[0].id);
  return (
    <div className="lib-overlay" role="dialog" aria-modal="true" aria-label="সেকশন লাইব্রেরি"
      onClick={onClose}>
      <div className="lib-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lib-head">
          <b>সেকশন লাইব্রেরি</b>
          <span className="settings-note">পছন্দের ডিজাইনে ক্লিক করলেই এই জায়গায় যোগ হয়ে যাবে</span>
          <button type="button" className="edit-btn" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
        </div>
        <div className="lib-cats" role="tablist">
          {DESIGN_CATEGORIES.map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={cat === c.id}
              className={`lib-cat${cat === c.id ? ' on' : ''}`}
              onClick={() => setCat(c.id)}>{c.bn}</button>
          ))}
        </div>
        <div className="lib-grid">
          {libraryDesigns(cat).map((d) => (
            <button key={d.id} type="button" className="lib-card"
              onClick={() => onPick(d.id)}>
              <img src={`/api/img/section-thumbs/${d.id}.jpg`} alt={`${d.name} ডিজাইন`}
                loading="lazy" />
              <span>স্টাইল {['১','২','৩','৪','৫','৬','৭','৮','৯'][d.style - 1]} — {d.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// Phase 27 (owner): Elementor-style — just two small icon buttons
// (+ add section, folder = section library), no big text buttons.
function InsertBar({ open, onToggle, onPick, onLibrary }) {
  return (
    <div className="insert-bar">
      <button type="button" className="insert-icon-btn" aria-expanded={open}
        onClick={onToggle} title="নতুন সেকশন যোগ করুন" aria-label="নতুন সেকশন যোগ করুন">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">{open
          ? <path d="M6 6l12 12M18 6L6 18" />
          : <path d="M12 5v14M5 12h14" />}</svg>
      </button>
      <button type="button" className="insert-icon-btn"
        onClick={onLibrary} title="সেকশন লাইব্রেরি" aria-label="সেকশন লাইব্রেরি">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>
      </button>
      {open && (
        <div className="insert-picker" role="menu" aria-label="সেকশনের ধরন বাছুন">
          {SECTION_TYPES.filter((t) => t !== 'design').map((t) => (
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
  const [libraryAt, setLibraryAt] = useState(null); // Phase 25: section library target index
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
  // Phase 20: on mobile the editor and preview are two panes behind
  // a clear segmented toggle (desktop shows both side by side).
  const [mobileView, setMobileView] = useState('edit');
  // Phase 28: preview device + click-to-edit selection.
  const [device, setDevice] = useState('desktop');
  const [selection, setSelection] = useState(null); // { sec, field }
  const [panelTab, setPanelTab] = useState('content');
  const previewRef = useRef(null);
  const panelRef = useRef(null);
  // Phase 20: unsaved-changes indicator — snapshot of the last
  // loaded/saved state, compared against the live form state.
  const [savedSnap, setSavedSnap] = useState(null);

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
        setSavedSnap(JSON.stringify({
          title: found.title || '', sections: found.sections || [],
          attached: Array.isArray(found.productIds) ? found.productIds : [],
          delivery: {
            inside: eff.areas[0].charge, outside: eff.areas[1].charge,
            freeDelivery: eff.freeDelivery,
          },
          design: cleanPageDesign(found.design),
        }));
      }
    })();
  }, [id]);

  const updateField = (i, key, value) =>
    setSections((prev) => setSectionData(prev, i, { ...(prev[i]?.data || {}), [key]: value }));

  // Phase 28: click in preview → select section+field, open panel.
  function selectElement(sec, field) {
    setSelection({ sec, field });
    setPanelTab('content');
    setTab('sections');
    setExpanded((prev) => [...new Set([...(prev === null ? [0] : prev), sec])]);
    if (window.innerWidth <= 900) setMobileView('edit');
  }
  function onPreviewClick(e) {
    const secEl = e.target.closest?.('[data-ws-sec]');
    if (!secEl) return;
    const fieldEl = e.target.closest?.('[data-ws-field]');
    selectElement(Number(secEl.dataset.wsSec), fieldEl?.dataset.wsField || null);
  }
  // Highlight the selected element in the preview (re-applied after
  // every render since preview nodes are recreated on edit).
  useEffect(() => {
    const frame = previewRef.current;
    if (!frame) return;
    frame.querySelectorAll('.ws-selected-el')
      .forEach((el) => el.classList.remove('ws-selected-el'));
    if (selection?.field) {
      const el = frame.querySelector(
        `[data-ws-sec="${selection.sec}"] [data-ws-field="${selection.field}"]`);
      if (el) el.classList.add('ws-selected-el');
    }
  }, [selection, sections, device, mobileView]);
  // Bring the panel into view and focus the field input on select.
  useEffect(() => {
    if (!selection?.field) return undefined;
    const t = setTimeout(() => {
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      panelRef.current?.querySelector('[data-panel-content] input, [data-panel-content] textarea')
        ?.focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(t);
  }, [selection]);
  const setElementField = (value) => {
    if (!selection?.field) return;
    const { sec, field } = selection;
    setSections((prev) => {
      const data = { ...(prev[sec]?.data || {}) };
      if (prev[sec]?.type === 'design') {
        data.fields = { ...(data.fields || {}), [field]: value };
      } else {
        data[field] = value;
      }
      return setSectionData(prev, sec, data);
    });
  };
  const setElementStyle = (style) => {
    if (!selection?.field) return;
    const { sec, field } = selection;
    setSections((prev) => {
      const data = { ...(prev[sec]?.data || {}) };
      const styles = { ...(data.styles || {}) };
      if (style && Object.keys(style).length) styles[field] = style;
      else delete styles[field];
      data.styles = styles;
      return setSectionData(prev, sec, data);
    });
  };

  const dirty = savedSnap !== null && JSON.stringify({
    title, sections, attached, delivery, design,
  }) !== savedSnap;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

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
  function pickLibrary(index, designId) {
    const sec = newDesignSection(designId, product);
    if (!sec) return;
    setSections((p) => {
      const list = [...p];
      list.splice(Math.min(index, list.length), 0, sec);
      return list;
    });
    remapExpanded((x) => (x >= index ? x + 1 : x));
    setExpanded((prev) => [...new Set([...(prev === null ? [0] : prev), index])]);
    setLibraryAt(null);
  }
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
      setSavedSnap(JSON.stringify({
        title: data.page.title || '', sections: data.page.sections || [],
        attached: Array.isArray(data.page.productIds) ? data.page.productIds : [],
        delivery: {
          inside: eff.areas[0].charge, outside: eff.areas[1].charge,
          freeDelivery: eff.freeDelivery,
        },
        design: cleanPageDesign(data.page.design),
      }));
      setMsg('সেভ হয়েছে — পাবলিক পেজে এখনই দেখা যাচ্ছে।');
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
  // Phase 27: live-preview products follow the current attach list.
  const previewProducts = orderableProducts(
    { productIds: attached, productId: page.productId }, products,
  ).map(publicProduct);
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

      <div className="editor-mobile-toggle" role="group" aria-label="এডিটর বা প্রিভিউ">
        <button type="button" aria-pressed={mobileView === 'edit'}
          className={mobileView === 'edit' ? 'on' : ''}
          onClick={() => setMobileView('edit')}>✎ এডিট করুন</button>
        <button type="button" aria-pressed={mobileView === 'preview'}
          className={mobileView === 'preview' ? 'on' : ''}
          onClick={() => setMobileView('preview')}>লাইভ প্রিভিউ</button>
      </div>

      <div className={`editor-layout show-${mobileView}`}>
        <div className="editor-pane">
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
            <PageDesignCard design={design} onChange={setDesign} />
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
              {selection && sections[selection.sec] && (
                <ElementPanel section={sections[selection.sec]}
                  sectionIndex={selection.sec} fieldKey={selection.field}
                  panelTab={panelTab} setPanelTab={setPanelTab}
                  onFieldChange={setElementField} onStyleChange={setElementStyle}
                  onClose={() => setSelection(null)} panelRef={panelRef} />
              )}
              <p className="settings-note">
                সেকশন টেনে (⠿ হ্যান্ডল ধরে) উপরে-নিচে সরান, অথবা ↑ ↓ বাটন
                ব্যবহার করুন। সুইচ বন্ধ করলে সেকশনটি পেজে দেখা যাবে না।
                যেকোনো জায়গায় নতুন সেকশন যোগ করা যাবে — কাস্টম কোড বক্সসহ।
                সব বদল &quot;সেভ করুন&quot; বাটনে সেভ হয়।
              </p>
              <InsertBar open={insertAt === 0}
                onToggle={() => setInsertAt(insertAt === 0 ? null : 0)}
                onPick={(t) => pickInsert(0, t)} onLibrary={() => setLibraryAt(0)} />
              {sections.map((s, i) => (
                <div key={i}>
                  <div
                    className={`settings-group sec-card${s.hidden ? ' sec-off' : ''}${dragOver === i && dragFrom !== null && dragFrom !== i ? ' drag-over' : ''}${dragFrom === i ? ' dragging' : ''}`}
                    onDragOver={(e) => { if (dragFromRef.current !== null) { e.preventDefault(); setDragOver(i); } }}
                    onDrop={(e) => { e.preventDefault(); dropOn(i); }}
                  >
                    <div className="sec-head">
                      <span className="drag-handle" draggable
                        title="টেনে ধরে উপরে-নিচে সরান"
                        aria-label="টেনে সরান"
                        onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch {} }}
                        onDragEnd={() => { setDrag(null); setDragOver(null); }}>
                        <span className="grip-dots" aria-hidden="true" />
                      </span>
                      <span className="sec-num" aria-hidden="true">{i + 1}</span>
                      <b className="sec-name">{s.type === 'design' ? (getDesign(s.data?.designId)?.name ? `${DESIGN_CATEGORIES.find((c) => c.id === getDesign(s.data.designId).category)?.bn || ''} — ${getDesign(s.data.designId).name}` : 'ডিজাইন সেকশন') : (SECTIONS[s.type]?.name || s.type)}</b>
                      {s.hidden && <span className="active-badge off">বন্ধ আছে — পেজে দেখা যাবে না</span>}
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
                        </label>
                        <button type="button" className="edit-btn sec-edit-btn" aria-expanded={isExpanded(i)}
                          onClick={() => toggleExpanded(i)}>
                          {isExpanded(i) ? 'বন্ধ করুন ▴' : '✎ এডিট করুন ▾'}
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
                    {isExpanded(i) && (
                      <div className="sec-body">
                        <p className="sec-body-hint">
                          নিচের ঘরগুলো বদলান — পাশের লাইভ প্রিভিউতে সাথে সাথে দেখা যাবে, শেষে <b>Save</b> করুন।
                        </p>
                        {s.type === 'design' ? (
                          <DesignFieldsEditor data={s.data || {}}
                            onChange={(data) => setSections((prev) => setSectionData(prev, i, data))} />
                        ) : (
                        <div className="sec-fields">
                          {Object.entries(s.data || {})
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
                        )}
                      </div>
                    )}
                  </div>
                  <InsertBar open={insertAt === i + 1}
                    onToggle={() => setInsertAt(insertAt === i + 1 ? null : i + 1)}
                    onPick={(t) => pickInsert(i + 1, t)} onLibrary={() => setLibraryAt(i + 1)} />
                </div>
              ))}
              {sections.length === 0 && (
                <p className="admin-empty">কোনো সেকশন নেই — উপরের বাটনে প্রথম সেকশনটি যোগ করুন।</p>
              )}
            </>
          )}
        </div>

        <div className="editor-preview editor-pane-preview">
          <div className="settings-group">
            <div className="sec-head">
              <b>লাইভ প্রিভিউ</b>
              <span className="device-toggle" role="group" aria-label="প্রিভিউ ডিভাইস">
                <button type="button" aria-pressed={device === 'desktop'}
                  className={device === 'desktop' ? 'on' : ''}
                  onClick={() => setDevice('desktop')} title="ডেস্কটপ ভিউ">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/></svg>
                  ডেস্কটপ
                </button>
                <button type="button" aria-pressed={device === 'mobile'}
                  className={device === 'mobile' ? 'on' : ''}
                  onClick={() => setDevice('mobile')} title="মোবাইল ভিউ">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>
                  মোবাইল
                </button>
              </span>
              <span className="sec-actions">
                <a className="edit-btn" href={`/s/${page.slug}`} target="_blank" rel="noreferrer">নতুন ট্যাবে ↗</a>
              </span>
            </div>
            {/* Phase 27 (owner): TRUE live preview — renders the
                current editor state client-side with the same
                SectionRenderer/PageShell as the storefront, so
                every edit/add/delete/reorder/toggle shows
                instantly, before Save. Capture is disabled and
                form submits/link clicks are blocked so the
                preview can never place an order or navigate. */}
            <div className={`live-preview-frame device-${device}`} ref={previewRef}
              onSubmitCapture={(e) => e.preventDefault()}
              onClickCapture={(e) => {
                const a = e.target.closest?.('a');
                if (a && !a.getAttribute('href')?.startsWith('#')) e.preventDefault();
                onPreviewClick(e);
              }}>
              <div className="live-preview-canvas">
              <PageShell templateId={page.templateId} shopName={title || page.title} design={design}>
                {sections.map((section, i) => (section.hidden ? null : (
                  <div key={i} data-ws-sec={i}
                    className={`ws-sec-wrap${selection?.sec === i ? ' ws-sec-selected' : ''}`}>
                    <SectionRenderer index={i} section={section} edit
                      page={{ ...page, title, sections }}
                      product={previewProducts[0] || null}
                      products={previewProducts}
                      capture={{ enabled: false, delaySeconds: 0 }}
                      delivery={getPageDelivery({ delivery })}
                      theme={getTheme(page.templateId)}
                      contact={{ phone: '', whatsapp: '' }} />
                  </div>
                )))}
              </PageShell>
              </div>
            </div>
            <p className="settings-note">
              যেকোনো লেখা বা ছবিতে ক্লিক করলেই বাম প্যানেলে এডিট করা যাবে। বদল সাথে সাথে এখানে দেখা যাবে — Save করলে লাইভ পেজে যাবে।
            </p>
          </div>
        </div>
      </div>

      {libraryAt !== null && (
        <SectionLibraryModal onClose={() => setLibraryAt(null)}
          onPick={(designId) => pickLibrary(libraryAt, designId)} />
      )}

      {/* Phase 18: always-visible Save bar (the owner could not find
          Save) — sticky at the bottom on desktop and mobile alike. */}
      <div className="editor-savebar">
        <span className="editor-savebar-note">
          {dirty
            ? <span className="dirty-note"><span className="dirty-dot" aria-hidden="true" />সেভ হয়নি এমন বদল আছে — Save করুন</span>
            : (msg || errMsg || 'সব বদল সেভ আছে। বদল করলে এখান থেকে Save করুন।')}
        </span>
        <button type="button" className="cta-btn add-btn editor-save-btn" onClick={save} disabled={saving}>
          {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : '✓ Save করুন'}
        </button>
      </div>
    </>
  );
}
