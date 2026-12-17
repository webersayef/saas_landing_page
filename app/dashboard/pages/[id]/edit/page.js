'use client';
// Phase 29 — design-only editing panel (Elementor model), opened
// in a new tab from the page list. Product / domain / delivery /
// URL / checkout-form settings live on the সেটিংস screen — NOT
// here. Left panel: click any text/image in the live canvas →
// General tab (text + optional link) + Style tab (desktop/mobile
// font size, margin/padding, colour/weight/alignment). Top bar:
// preview icon (full page, new tab) + Publish — disabled until a
// change is made, Publish saves live. Section operations come from
// lib/page-sections.js; saving goes through PATCH /api/me/pages,
// which is tenant-scoped — only the owner can publish.
//
// Phase 34 (owner): FULL SCREEN like Elementor — the dashboard
// sidebar opens collapsed to the icon rail on this route, panel +
// canvas fill the rest of the screen edge to edge (no max-width
// cap), the top bar (eye + Publish) is sticky
// and always visible while panel/canvas scroll inside. Clicking
// a section shows ONLY that section in the left panel (General /
// Style tabs, incl. the section's remaining fields) — the old
// stack of every section card is gone. Nothing selected → the
// page design card (theme colour / page width / font) + a compact
// section jump list; the Navigator List still jumps between
// sections from the canvas.
import { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SECTIONS, SECTION_TYPES, TEMPLATES, getTheme } from '@/lib/templates';
import {
  insertSection, removeSection, moveSection, reorderSection, duplicateSection,
  toggleSectionHidden, setSectionData,
} from '@/lib/page-sections';
import { getPageDelivery } from '@/lib/checkout';
import { orderableProducts, publicProduct } from '@/lib/products';
import { isEditorDirty, canPublish } from '@/lib/editor-publish';
import { pushHistory, undoHistory, redoHistory } from '@/lib/editor-history';
import SectionRenderer from '@/components/SectionRenderer';
import PageShell from '@/components/PageShell';
import { cleanPageDesign } from '@/lib/page-design';
import { cleanPageSettings } from '@/lib/page-settings';
import { copiedStyleFor, applyCopiedStyle, clearElementField } from '@/lib/section-styles';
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
  imageUrl: 'ছবি',
  ctaText: 'বাটনের লেখা',
  text: 'লেখা',
  price: 'দাম (৳)',
  oldPrice: 'আগের দাম (৳)',
  endsAtMidnight: 'মাঝরাতে অফার শেষ হবে',
  title: 'শিরোনাম',
  buttonText: 'বাটনের লেখা',
  items: 'আইটেমসমূহ (প্রতি লাইনে একটি)',
  steps: 'ধাপসমূহ (প্রতি লাইনে একটি)',
  images: 'ছবিসমূহ',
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


// Phase 33 — Elementor-style image controls. The panel shows the
// image itself (never a URL text box); Change Image opens the
// media library / upload. Gallery/slider fields get a thumbnail
// box with multi-select, reorder and remove.
const displayImageUrl = (url) => String(url || '')
  .replace(/^\/template-assets\//, '/api/img/template-assets/');

function SingleImageField({ label, value, onChange }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  return (
    <div className="field field-wide">
      <label>{label}</label>
      <button type="button" className="ws-image-box"
        onClick={() => setPickerOpen(true)}
        aria-label={`${label} পরিবর্তন করুন`}>
        {value
          ? <img src={displayImageUrl(value)} alt="" />
          : <span className="ws-image-empty">ছবি বাছুন</span>}
        <span className="ws-image-change">ছবি পরিবর্তন করুন</span>
      </button>
      {value && (
        <button type="button" className="edit-btn ws-image-remove"
          onClick={() => onChange('')}>ছবি সরান</button>
      )}
      <MediaPicker open={pickerOpen} multiple={false}
        onClose={() => setPickerOpen(false)}
        onPick={(urls) => { if (urls[0]) onChange(urls[0]); }} />
    </div>
  );
}

function GalleryField({ label, values, onChange, max = 12, replaceOnPick = false }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const list = (Array.isArray(values) ? values : []).filter(Boolean);
  const move = (i, dir) => {
    const next = [...list];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="field field-wide">
      <label>{label}</label>
      <div className="ws-gallery-box">
        {list.map((url, i) => (
          <div className="ws-gallery-item" key={`${url}-${i}`}>
            <img src={displayImageUrl(url)} alt="" />
            <span className="ws-gallery-actions">
              <button type="button" aria-label="বামে সরান" disabled={i === 0}
                onClick={() => move(i, -1)}>←</button>
              <button type="button" aria-label="ডানে সরান" disabled={i === list.length - 1}
                onClick={() => move(i, 1)}>→</button>
              <button type="button" aria-label="ছবি সরান"
                onClick={() => onChange(list.filter((_, j) => j !== i))}>✕</button>
            </span>
          </div>
        ))}
        <button type="button" className="ws-gallery-add"
          onClick={() => setPickerOpen(true)}>
          <span aria-hidden="true">＋</span>
          {replaceOnPick ? 'ছবি বাছুন' : 'ছবি যোগ করুন'}
        </button>
      </div>
      <MediaPicker open={pickerOpen} multiple
        onClose={() => setPickerOpen(false)}
        onPick={(urls) => onChange((replaceOnPick ? urls : [...list, ...urls]).slice(0, max))} />
    </div>
  );
}

function FieldEditor({ sectionType, fieldKey, value, onChange }) {
  const kind = fieldKind(sectionType, fieldKey, value);
  const label = FIELD_LABELS[fieldKey] || fieldKey;

  if (kind === 'checkbox') {
    return (
      <label className="check-row field-wide">
        <input type="checkbox" checked={!!value}
          onChange={(e) => onChange(e.target.checked)} /> {label}
      </label>
    );
  }
  if (fieldKey === 'imageUrl') {
    return <SingleImageField label={label} value={value || ''} onChange={onChange} />;
  }
  if (fieldKey === 'images') {
    return <GalleryField label={label} values={Array.isArray(value) ? value : []} onChange={onChange} />;
  }
  if (kind === 'lines') {
    const lines = Array.isArray(value) ? value : [];
    return (
      <div className="field field-wide">
        <label>{label}</label>
        <textarea rows={Math.max(3, lines.length)} value={lines.join('\n')}
          onChange={(e) => onChange(e.target.value.split('\n'))} />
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
      </div>
    );
  }
  return (
    <div className="field">
      <label>{label}</label>
      <input type={kind === 'number' ? 'number' : 'text'} value={value ?? ''}
        onChange={(e) => onChange(kind === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />
    </div>
  );
}


// added at ANY position, not only at the bottom. Tapping it opens a
// picker grid of every section type (code-box included).

// Phase 25 — editable fields of an owner design section, generated
// from the design's field schema + section colour override.
// Phase 34: excludeField hides the field already open at the top
// of the panel (no duplicate inputs); hideColor drops the colour
// row when the Style tab already carries section colours.
function DesignFieldsEditor({ data, onChange, excludeField = null, hideColor = false }) {
  const design = getDesign(data?.designId);
  if (!design) return <p className="settings-note">ডিজাইনটি পাওয়া যাচ্ছে না।</p>;
  const fields = data.fields || {};
  const setField = (key, v) => onChange({ ...data, fields: { ...fields, [key]: v } });
  const imageFields = design.fields.filter((f) => f.kind === 'image');
  const isSlider = design.category === 'slider';
  const setSliderImages = (urls) => {
    const next = { ...fields };
    imageFields.forEach((f, i) => { next[f.key] = urls[i] || ''; });
    onChange({ ...data, fields: next });
  };
  // A clicked slider image already opens the gallery box above —
  // don't render it a second time in the remaining-fields list.
  const sliderGalleryAbove = isSlider
    && imageFields.some((f) => f.key === excludeField);
  let galleryShown = false;
  return (
    <div className="sec-fields">
      {!hideColor && (
      <div className="field">
        <label>সেকশনের প্রধান কালার</label>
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
      )}
      {design.fields.filter((f) => f.key !== excludeField).map((f) => {
        if (sliderGalleryAbove && f.kind === 'image') return null;
        if (isSlider && f.kind === 'image') {
          if (galleryShown) return null;
          galleryShown = true;
          return (
            <GalleryField key="slider-images" label="স্লাইডারের ছবিসমূহ"
              values={imageFields.map((x) => fields[x.key] ?? x.default)}
              max={imageFields.length} replaceOnPick onChange={setSliderImages} />
          );
        }
        if (f.kind === 'image') {
          return (
            <SingleImageField key={f.key} label={f.label}
              value={fields[f.key] ?? f.default}
              onChange={(v) => setField(f.key, v)} />
          );
        }
        return (
          <div key={f.key} className={`field${f.kind === 'textarea' ? ' field-wide' : ''}`}>
            <label>{f.label}</label>
            {f.kind === 'textarea' ? (
              <textarea rows={3} value={fields[f.key] ?? f.default}
                onChange={(e) => setField(f.key, e.target.value)} />
            ) : (
              <input value={fields[f.key] ?? f.default}
                onChange={(e) => setField(f.key, e.target.value)} />
            )}
          </div>
        );
      })}
    </div>
  );
}


// Phase 28 — Elementor-style element panel: clicking any text/image
// in the live preview selects that exact field; this panel (top of
// the সেকশন tab) edits its content and, on the স্টাইল tab, its
// colour / font size / weight / alignment / background. Styles are
// stored in section.data.styles[fieldKey] and render identically on
// the storefront and in the preview.
function StyleControls({ style, isImage, onChange, hideColors = false }) {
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
  // Phase 29: font size is separate for desktop and mobile.
  const sizeRow = (label, key) => (
    <div className="field">
      <label>{label} {st[key] ? `(${st[key]}px)` : '(ডিফল্ট)'}</label>
      <div className="style-size-row">
        <input type="range" min="10" max="80" step="1"
          value={st[key] || 18}
          onChange={(e) => set({ [key]: Number(e.target.value) })} />
        <input type="number" min="10" max="80" value={st[key] || ''}
          placeholder="px"
          onChange={(e) => set({ [key]: e.target.value === '' ? '' : Number(e.target.value) })} />
        {st[key] && (
          <button type="button" className="edit-btn"
            onClick={() => set({ [key]: '' })}>রিসেট</button>
        )}
      </div>
    </div>
  );
  // Phase 29: margin / padding, four sides (px).
  const spaceRow = (label, prefix) => (
    <div className="field">
      <label>{label} (px)</label>
      <div className="style-space-grid">
        {[['Top', 'উপরে'], ['Bottom', 'নিচে'], ['Left', 'বামে'], ['Right', 'ডানে']].map(([side, sideLabel]) => (
          <label key={side} className="style-space-cell">
            <span>{sideLabel}</span>
            <input type="number" value={st[`${prefix}${side}`] ?? ''} placeholder="0"
              onChange={(e) => set({
                [`${prefix}${side}`]: e.target.value === '' ? '' : Number(e.target.value),
              })} />
          </label>
        ))}
      </div>
    </div>
  );
  return (
    <div className="sec-fields">
      {!hideColors && !isImage && colorRow('লেখার কালার', 'color', '#111111')}
      {!hideColors && colorRow('ব্যাকগ্রাউন্ড কালার', 'bg', '#ffffff')}
      {!isImage && (
        <>
          {sizeRow('ফন্ট সাইজ — ডেস্কটপ', 'fontSize')}
          {sizeRow('ফন্ট সাইজ — মোবাইল', 'fontSizeMobile')}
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
      {isImage && (
        <>
          {/* Phase 34 (owner): overall size first — one scale %
              moves width+height together proportionally (no crop),
              centred. Moving it clears the separate width/height
              so the proportion is exact; those stay below. */}
          <div className="field">
            <label>ছবির সাইজ — সবদিকে {st.imageScale ? `(${st.imageScale}%)` : '(ডিফল্ট)'}</label>
            <div className="style-size-row">
              <input type="range" min="10" max="100" step="1"
                value={st.imageScale || 100}
                aria-label="ছবির সাইজ — সবদিকে (%)"
                onChange={(e) => set({
                  imageScale: Number(e.target.value), imageWidth: '', imageHeight: '',
                })} />
              <input type="number" min="10" max="100" value={st.imageScale || ''}
                placeholder="%" aria-label="ছবির সাইজ — সবদিকে (%)"
                onChange={(e) => set({
                  imageScale: e.target.value === '' ? '' : Number(e.target.value),
                  imageWidth: '', imageHeight: '',
                })} />
              {st.imageScale && (
                <button type="button" className="edit-btn"
                  onClick={() => set({ imageScale: '' })}>রিসেট</button>
              )}
            </div>
          </div>
          <div className="field">
            <label>ছবির প্রস্থ {st.imageWidth ? `(${st.imageWidth}%)` : '(ডিফল্ট)'}</label>
            <div className="style-size-row">
              <input type="range" min="10" max="100" step="1"
                value={st.imageWidth || 100}
                onChange={(e) => set({ imageWidth: Number(e.target.value) })} />
              <input type="number" min="10" max="100" value={st.imageWidth || ''}
                placeholder="%" aria-label="ছবির প্রস্থ (%)"
                onChange={(e) => set({ imageWidth: e.target.value === '' ? '' : Number(e.target.value) })} />
              {st.imageWidth && (
                <button type="button" className="edit-btn"
                  onClick={() => set({ imageWidth: '' })}>রিসেট</button>
              )}
            </div>
          </div>
          <div className="field">
            <label>ছবির উচ্চতা {st.imageHeight ? `(${st.imageHeight}px)` : '(অটো)'}</label>
            <div className="style-size-row">
              <input type="range" min="60" max="900" step="10"
                value={st.imageHeight || 360}
                onChange={(e) => set({ imageHeight: Number(e.target.value) })} />
              <input type="number" min="60" max="1200" value={st.imageHeight || ''}
                placeholder="px" aria-label="ছবির উচ্চতা (px)"
                onChange={(e) => set({ imageHeight: e.target.value === '' ? '' : Number(e.target.value) })} />
              {st.imageHeight && (
                <button type="button" className="edit-btn"
                  onClick={() => set({ imageHeight: '' })}>অটো</button>
              )}
            </div>
          </div>
          <div className="field">
            <label>ছবি বসানো</label>
            <select value={st.imageFit || 'cover'}
              onChange={(e) => set({ imageFit: e.target.value })}>
              <option value="cover">ভরে বসবে (Cover)</option>
              <option value="contain">পুরো ছবি দেখাবে (Contain)</option>
              <option value="fill">টেনে বসবে (Fill)</option>
            </select>
          </div>
        </>
      )}
      {spaceRow('মার্জিন', 'margin')}
      {spaceRow('প্যাডিং', 'padding')}
    </div>
  );
}

// Classic-section fields whose text can become a link (the
// renderer wraps exactly these; button labels already sit inside
// their own anchors, code/number fields are not text).
const LINKABLE_KEYS = new Set([
  'headline', 'subtext', 'badgeText', 'text', 'title',
  'problemTitle', 'solutionTitle', 'problems', 'solutions', 'imageUrl',
]);

function SectionColorControls({ section, design, onBgChange, onColorChange }) {
  const mainColor = section.type === 'design'
    ? (section.data?.color || '') : (section.color || '');
  return (
    <>
      <div className="field">
        <label>সেকশনের প্রধান কালার</label>
        <div className="color-row">
          <input type="color" value={mainColor || design?.accent || '#7c3aed'}
            onChange={(e) => onColorChange(e.target.value)} />
          <span>{mainColor || (section.type === 'design' ? 'পেজের থিম কালার' : 'ডিফল্ট')}</span>
          {mainColor && (
            <button type="button" className="edit-btn"
              onClick={() => onColorChange('')}>রিসেট</button>
          )}
        </div>
      </div>
      <div className="field">
        <label>সেকশনের ব্যাকগ্রাউন্ড কালার</label>
        <div className="color-row">
          <input type="color" value={section.bg || '#ffffff'}
            onChange={(e) => onBgChange(e.target.value)} />
          <span>{section.bg || 'ডিফল্ট'}</span>
          {section.bg && (
            <button type="button" className="edit-btn"
              onClick={() => onBgChange('')}>রিসেট</button>
          )}
        </div>
      </div>
    </>
  );
}

function ElementPanel({ section, sectionIndex, sectionCount, fieldKey, panelTab, setPanelTab,
  onFieldChange, onStyleChange, onLinkChange, onSocialLinkChange, onSectionBgChange,
  onSectionColorChange, onSectionDataChange, onClassicFieldChange,
  checkoutHeader, onCheckoutHeaderChange,
  onMoveSection, onToggleHidden, onDeleteSection, onDragStart, onDragEnd,
  onClose, panelRef }) {
  const isDesign = section.type === 'design';
  const design = isDesign ? getDesign(section.data?.designId) : null;
  // Phase 36 (owner): checkout colour is Settings-only
  // (চেকআউট → স্টাইল থিম কালার) — no colour controls for the
  // checkout section in the editor panel at all.
  const isCheckout = section.type === 'orderForm' || design?.category === 'checkout';
  const designField = design?.fields.find((f) => f.key === fieldKey) || null;
  const socialNet = fieldKey?.startsWith('social:') ? fieldKey.slice(7) : null;
  const itemMatch = fieldKey ? /^([A-Za-z0-9_]+):(\d+)$/.exec(fieldKey) : null;
  const itemValue = itemMatch
    ? section.data?.[itemMatch[1]]?.[Number(itemMatch[2])] : undefined;
  const label = socialNet
    ? `${socialNet[0].toUpperCase()}${socialNet.slice(1)} আইকন`
    : itemMatch ? 'লাইন'
    : designField?.label || FIELD_LABELS[fieldKey] || fieldKey || 'সেকশন';
  const isImage = designField?.kind === 'image'
    || fieldKey === 'imageUrl' || fieldKey === 'images';
  const secName = isDesign
    ? (design?.name || 'ডিজাইন সেকশন')
    : (SECTIONS[section.type]?.name || section.type);
  const linkable = !socialNet && !itemMatch && (isDesign
    ? !!designField && designField.kind !== 'image'
    : LINKABLE_KEYS.has(fieldKey)
      || (fieldKey === 'items' && section.type === 'benefits'));
  const sliderImageFields = design?.category === 'slider'
    ? design.fields.filter((f) => f.kind === 'image') : [];
  const setSliderImages = (urls) => {
    const fields = { ...(section.data?.fields || {}) };
    sliderImageFields.forEach((f, i) => { fields[f.key] = urls[i] || ''; });
    onSectionDataChange({ ...(section.data || {}), fields });
  };
  // Phase 34: the General tab carries THIS section's remaining
  // fields below the clicked one (all of them when the whole
  // section is selected) — fields that click-to-edit cannot reach
  // (reviews, FAQ, code box…) stay editable, and no other
  // section's fields ever appear in the panel. Internal keys
  // (styles/links) are not fields.
  const classicRest = isDesign ? [] : Object.entries(section.data || {})
    .filter(([key, value]) => key !== fieldKey
      && key !== 'styles' && key !== 'links' && key !== 'socialLinks' && key !== 'deleted'
      // Phase 37: orderForm title is superseded by the checkout
      // header band (edited below) — never show a dead field.
      && !(section.type === 'orderForm' && key === 'title')
      && !(section.type === 'codeBox'
        && ['html', 'css', 'js'].includes(key) && !String(value || '').trim()));
  // Phase 37: a design checkout's own fields are dead too — the
  // template's built-in checkout no longer renders; only our
  // checkout + header band controls remain.
  const designRest = isDesign && design && !isCheckout ? design.fields.filter((f) => f.key !== fieldKey
    && !(sliderImageFields.some((x) => x.key === fieldKey) && f.kind === 'image')) : [];
  const hasRest = isDesign ? designRest.length > 0 : classicRest.length > 0;
  return (
    <div className="settings-group element-panel" ref={panelRef}>
      <div className="sec-head">
        <span className="sec-num" aria-hidden="true">{sectionIndex + 1}</span>
        <b>{fieldKey ? label : secName}</b>
        <span className="muted">সেকশন {sectionIndex + 1} · {secName}</span>
        {section.hidden && <span className="active-badge off">বন্ধ আছে — পেজে দেখা যাবে না</span>}
        <span className="sec-actions">
          <button type="button" className="edit-btn" onClick={onClose}
            aria-label="প্যানেল বন্ধ করুন">✕</button>
        </span>
      </div>
      {/* Phase 34: this section's own controls (the old stacked
          card header, now only for the selected section). */}
      <div className="ws-section-controls">
        <span className="drag-handle" draggable
          title="টেনে ধরে উপরে-নিচে সরান" aria-label="টেনে সরান"
          onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <span className="grip-dots" aria-hidden="true" />
        </span>
        <button type="button" className="edit-btn" title="উপরে নিন" aria-label="উপরে নিন"
          disabled={sectionIndex === 0} onClick={() => onMoveSection(-1)}>↑</button>
        <button type="button" className="edit-btn" title="নিচে নিন" aria-label="নিচে নিন"
          disabled={sectionIndex === sectionCount - 1} onClick={() => onMoveSection(1)}>↓</button>
        <label className="sec-toggle" title={section.hidden ? 'চালু করুন' : 'বন্ধ করুন'}>
          <input type="checkbox" checked={!section.hidden}
            aria-label={`${secName} চালু/বন্ধ`}
            onChange={onToggleHidden} />
          <span className="sec-toggle-track" aria-hidden="true" />
        </label>
        <button type="button" className="danger-btn" onClick={onDeleteSection}>মুছুন</button>
      </div>
      <div className="element-panel-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={panelTab === 'content'}
          className={panelTab === 'content' ? 'on' : ''}
          onClick={() => setPanelTab('content')}>জেনারেল</button>
        <button type="button" role="tab" aria-selected={panelTab === 'style'}
          className={panelTab === 'style' ? 'on' : ''}
          onClick={() => setPanelTab('style')}>স্টাইল</button>
      </div>
      {panelTab === 'content' ? (
        <div className="element-panel-body" data-panel-content>
          {isCheckout && checkoutHeader && onCheckoutHeaderChange && (
            <div className="sec-fields">
              <label className="check-row">
                <input type="checkbox" checked={checkoutHeader.enabled}
                  onChange={(e) => onCheckoutHeaderChange({
                    ...checkoutHeader, enabled: e.target.checked,
                  })} />
                চেকআউট বক্সের উপরে হেডার ব্যান্ড দেখান
              </label>
              {checkoutHeader.enabled && (
                <>
                  <div className="field">
                    <label>হেডারের শিরোনাম</label>
                    <input value={checkoutHeader.title}
                      onChange={(e) => onCheckoutHeaderChange({
                        ...checkoutHeader, title: e.target.value,
                      })} />
                  </div>
                  <div className="field">
                    <label>হেডারের ছোট লাইন</label>
                    <input value={checkoutHeader.subtitle}
                      onChange={(e) => onCheckoutHeaderChange({
                        ...checkoutHeader, subtitle: e.target.value,
                      })} />
                  </div>
                </>
              )}
            </div>
          )}
          {socialNet ? (
            <div className="field field-wide">
              <label>{label}ের লিংক (URL)</label>
              <input value={section.data?.socialLinks?.[socialNet] || ''}
                placeholder="https://facebook.com/…"
                onChange={(e) => onSocialLinkChange(e.target.value)} />
            </div>
          ) : itemMatch ? (
            <div className="field field-wide">
              <label>লাইনের লেখা</label>
              <input value={typeof itemValue === 'object'
                  ? (itemValue?.text || itemValue?.q || '') : (itemValue || '')}
                onChange={(e) => onFieldChange(e.target.value)} />
            </div>
          ) : fieldKey && isDesign && designField && !isCheckout ? (
            designField.kind === 'image' && sliderImageFields.length ? (
              <GalleryField label="স্লাইডারের ছবিসমূহ"
                values={sliderImageFields.map((f) => section.data.fields?.[f.key] ?? f.default)}
                max={sliderImageFields.length} replaceOnPick
                onChange={setSliderImages} />
            ) : designField.kind === 'image' ? (
              <SingleImageField label={designField.label}
                value={section.data.fields?.[fieldKey] ?? designField.default}
                onChange={onFieldChange} />
            ) : (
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
            )
          ) : fieldKey && !(isCheckout && (isDesign || fieldKey === 'title')) ? (
            <div className="sec-fields">
              <FieldEditor sectionType={section.type} fieldKey={fieldKey}
                value={section.data?.[fieldKey]}
                onChange={onFieldChange} />
            </div>
          ) : null}
          {linkable && (
            <div className="field field-wide">
              <label>লিংক (URL) — ঐচ্ছিক</label>
              <input value={section.data?.links?.[fieldKey] || ''}
                placeholder="https://… অথবা #order"
                onChange={(e) => onLinkChange(e.target.value)} />
            </div>
          )}
          {hasRest && (
            <div className="sec-body ws-section-fields">
              <p className="ws-section-fields-title">
                {fieldKey ? 'এই সেকশনের বাকি ফিল্ড' : 'এই সেকশনের সব ফিল্ড'}
              </p>
              {isDesign ? (
                <DesignFieldsEditor data={section.data || {}}
                  onChange={onSectionDataChange}
                  excludeField={fieldKey} hideColor />
              ) : (
                <div className="sec-fields">
                  {classicRest.map(([key, value]) => (
                    <FieldEditor key={key} sectionType={section.type} fieldKey={key} value={value}
                      onChange={(v) => onClassicFieldChange(key, v)} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="element-panel-body">
          {!isCheckout && (
            <SectionColorControls section={section} design={design}
              onBgChange={onSectionBgChange} onColorChange={onSectionColorChange} />
          )}
          {fieldKey && (
            <StyleControls style={section.data?.styles?.[fieldKey]}
              isImage={isImage} onChange={onStyleChange} hideColors={isCheckout} />
          )}
        </div>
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

// Phase 29c (owner, Elementor screenshot): clicking a section in
// the canvas shows this small floating toolbar on top of it —
// + add section below, ::: drag to reorder, × delete. No
// always-visible bars between sections any more.
// Phase 30 (owner): toolbar + does NOT open a list. It drops an
// empty dashed placeholder box holding the same + / folder icons
// as the bottom add area; those then behave exactly like the
// bottom ones. Phase 31 (owner): the placeholder sits ABOVE the
// clicked section, and adding from it inserts above that section.
function SectionToolbar({ index, addActive, onToggleAdd,
  onDelete, onDragStart, onDragEnd }) {
  return (
    <div className="ws-sec-toolbar" role="toolbar" aria-label="সেকশনের অপশন"
      style={index === 0 ? { top: 6 } : undefined}>
      <button type="button" aria-expanded={addActive} onClick={onToggleAdd}
        title="উপরে নতুন সেকশন যোগ করুন" aria-label="উপরে নতুন সেকশন যোগ করুন">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      <span className="ws-sec-toolbar-drag" draggable
        title="টেনে ধরে উপরে-নিচে সরান" aria-label="টেনে সরান"
        onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>
      </span>
      <button type="button" onClick={onDelete}
        title="সেকশন মুছুন" aria-label="সেকশন মুছুন">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}

function sectionDisplayName(s) {
  if (s.type === 'design') {
    const d = getDesign(s.data?.designId);
    if (!d) return 'ডিজাইন সেকশন';
    const cat = DESIGN_CATEGORIES.find((c) => c.id === d.category)?.bn || '';
    return cat ? `${cat} — ${d.name}` : d.name;
  }
  return SECTIONS[s.type]?.name || s.type;
}

// Phase 29c: Elementor Navigator — corner List panel with every
// section; click selects + scrolls, drag reorders, eye shows/hides.
function NavigatorPanel({ sections, selection, onSelect, onToggleHidden,
  onClose, dragFrom, dragOver, onDragStart, onDragEnd, onDragOver, onDrop }) {
  return (
    <div className="ws-navigator" role="dialog" aria-label="সেকশনের লিস্ট">
      <div className="ws-navigator-head">
        <b>সেকশনের লিস্ট</b>
        <button type="button" className="edit-btn" onClick={onClose}
          aria-label="লিস্ট বন্ধ করুন">✕</button>
      </div>
      <div className="ws-navigator-list">
        {sections.map((s, i) => (
          <div key={i}
            className={`ws-navigator-item${selection?.sec === i ? ' on' : ''}${s.hidden ? ' off' : ''}${dragOver === i && dragFrom !== null && dragFrom !== i ? ' drag-over' : ''}`}
            onDragOver={(e) => onDragOver(e, i)}
            onDrop={(e) => { e.preventDefault(); onDrop(i); }}>
            <span className="ws-navigator-grip" draggable
              title="টেনে ধরে উপরে-নিচে সরান" aria-label="টেনে সরান"
              onDragStart={(e) => onDragStart(e, i)} onDragEnd={onDragEnd}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>
            </span>
            <button type="button" className="ws-navigator-name"
              onClick={() => onSelect(i)}>
              <span className="sec-num" aria-hidden="true">{i + 1}</span>
              {sectionDisplayName(s)}
            </button>
            <button type="button" className="ws-navigator-eye"
              title={s.hidden ? 'দেখান' : 'লুকান'}
              aria-label={s.hidden ? 'সেকশন দেখান' : 'সেকশন লুকান'}
              onClick={() => onToggleHidden(i)}>
              {s.hidden ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.2A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 3.7M6.6 6.9A16.9 16.9 0 0 0 2 12s3.5 7 10 7c1.5 0 2.9-.4 4.1-1"/></svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
              )}
            </button>
          </div>
        ))}
        {sections.length === 0 && <p className="settings-note">কোনো সেকশন নেই।</p>}
      </div>
    </div>
  );
}

// Phase 27 (owner): Elementor-style — just two small icon buttons
// (+ add section, folder = section library), no big text buttons.
function InsertBar({ open, onToggle, onPick, onLibrary, canvas }) {
  return (
    <div className={`insert-bar${canvas ? ' insert-bar-canvas' : ''}`}>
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

export default function EditPage({ params }) {
  const { id } = use(params);
  const [page, setPage] = useState(undefined); // undefined = loading, null = not found
  const [product, setProduct] = useState(null);
  const [products, setProducts] = useState([]);
  const [design, setDesign] = useState(() => cleanPageDesign(null));
  const [sections, setSections] = useState([]);
  const [canvasInsertAt, setCanvasInsertAt] = useState(null); // Phase 29b: picker open in live canvas
  const [libraryAt, setLibraryAt] = useState(null); // Phase 25: section library target index
  const [dragFrom, setDragFrom] = useState(null);
  // Ref mirror: drop can fire before React re-renders the dragstart
  // state (fast drags), so the drop handler reads the ref.
  const dragFromRef = useRef(null);
  const setDrag = (i) => { dragFromRef.current = i; setDragFrom(i); };
  const [dragOver, setDragOver] = useState(null);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [saving, setSaving] = useState(false);
  // Phase 20: on mobile the editor and preview are two panes behind
  // a clear segmented toggle (desktop shows both side by side).
  const [mobileView, setMobileView] = useState('edit');
  // Phase 28: preview device + click-to-edit selection.
  const [device, setDevice] = useState('desktop');
  const [selection, setSelection] = useState(null); // { sec, field }
  const [navOpen, setNavOpen] = useState(false); // Phase 29c: Navigator list
  const [placeholderAt, setPlaceholderAt] = useState(null); // Phase 30/31: empty add-box insert index ABOVE a section (toolbar +)
  const [panelTab, setPanelTab] = useState('content');
  // Phase 31: right-click context menu in the canvas + the style
  // clipboard. copiedStyle null = nothing copied yet (Paste Style
  // disabled); {} = copied a default look (paste clears custom).
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y, sec, field }
  const [copiedStyle, setCopiedStyle] = useState(null);
  // Right-click selects the element but must not yank the panel
  // into view / steal focus (that scroll would close the menu).
  const skipPanelFocusRef = useRef(false);
  const previewRef = useRef(null);
  const panelRef = useRef(null);
  // Phase 20: unsaved-changes indicator — snapshot of the last
  // loaded/saved state, compared against the live form state.
  const [savedSnap, setSavedSnap] = useState(null);
  // Phase 41: undo/redo history (snapshots of sections+design,
  // coalesced 600ms so typing is one step, cap 50).
  const [history, setHistory] = useState({ past: [], future: [] });
  const committedRef = useRef(null); // last committed snapshot JSON
  const applyingHistoryRef = useRef(false);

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
        setSections(found.sections || []);
        setDesign(cleanPageDesign(found.design));
        const all = pr.products || [];
        setProducts(all);
        // Section defaults come from the first attached product,
        // else the legacy single product.
        const firstId = (found.productIds && found.productIds[0]) || found.productId;
        setProduct(all.find((x) => x.id === firstId) || null);
        setSavedSnap(JSON.stringify({
          sections: found.sections || [],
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
    setPlaceholderAt(null);
    setPanelTab(field ? 'content' : 'style');
    if (window.innerWidth <= 900) setMobileView('edit');
  }
  // Phase 40: resolve the clicked LINE — a list-item marker
  // (items:2) or social icon wins over the whole-list field, and
  // clicking a line's icon (no field of its own) selects the first
  // field inside that line's row/box. Only a click on bare section
  // area selects the whole section.
  function fieldFromEvent(e) {
    const lineEl = e.target.closest?.('[data-ws-field*=":"]');
    if (lineEl) return lineEl.dataset.wsField;
    const fieldEl = e.target.closest?.('[data-ws-field]');
    if (fieldEl) return fieldEl.dataset.wsField;
    const rowEl = e.target.closest?.('li, .row, .feat, .item, .ps-box');
    const inner = rowEl?.querySelector?.('[data-ws-field]');
    return inner?.dataset.wsField || null;
  }
  function onPreviewClick(e) {
    const secEl = e.target.closest?.('[data-ws-sec]');
    if (!secEl) return;
    selectElement(Number(secEl.dataset.wsSec), fieldFromEvent(e));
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
    if (skipPanelFocusRef.current) { skipPanelFocusRef.current = false; return undefined; }
    const t = setTimeout(() => {
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      panelRef.current?.querySelector('[data-panel-content] input, [data-panel-content] textarea')
        ?.focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(t);
  }, [selection]);
  const setElementField = (value) => {
    if (!selection?.field || selection.field.startsWith('social:')) return;
    const { sec, field } = selection;
    const itemMatch = /^([A-Za-z0-9_]+):(\d+)$/.exec(field);
    if (itemMatch) {
      setSections((prev) => {
        const data = { ...(prev[sec]?.data || {}) };
        const arr = [...(data[itemMatch[1]] || [])];
        const cur = arr[Number(itemMatch[2])];
        arr[Number(itemMatch[2])] = cur && typeof cur === 'object'
          ? { ...cur, text: value } : value;
        data[itemMatch[1]] = arr;
        return setSectionData(prev, sec, data);
      });
      return;
    }
    setSections((prev) => {
      const data = { ...(prev[sec]?.data || {}) };
      if (prev[sec]?.type === 'design') {
        data.fields = { ...(data.fields || {}), [field]: value };
        if (value) data.deleted = (data.deleted || []).filter((x) => x !== field);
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

  const setElementLink = (url) => {
    if (!selection?.field) return;
    const { sec, field } = selection;
    setSections((prev) => {
      const data = { ...(prev[sec]?.data || {}) };
      const links = { ...(data.links || {}) };
      if (url && url.trim()) links[field] = url.trim();
      else delete links[field];
      data.links = links;
      return setSectionData(prev, sec, data);
    });
  };

  const setSocialLink = (url) => {
    if (!selection?.field?.startsWith('social:')) return;
    const { sec, field } = selection;
    const net = field.slice(7);
    setSections((prev) => {
      const data = { ...(prev[sec]?.data || {}) };
      const socialLinks = { ...(data.socialLinks || {}) };
      if (url && url.trim()) socialLinks[net] = url.trim();
      else delete socialLinks[net];
      data.socialLinks = socialLinks;
      return setSectionData(prev, sec, data);
    });
  };

  // Phase 41: record history after edits settle.
  useEffect(() => {
    if (!page) return undefined;
    const snap = { sections, design };
    const json = JSON.stringify(snap);
    if (committedRef.current === null) { committedRef.current = json; return undefined; }
    if (json === committedRef.current) return undefined;
    if (applyingHistoryRef.current) {
      applyingHistoryRef.current = false;
      committedRef.current = json;
      return undefined;
    }
    const prev = JSON.parse(committedRef.current);
    const timer = setTimeout(() => {
      committedRef.current = json;
      setHistory((h) => ({ past: pushHistory(h.past, prev), future: [] }));
    }, 600);
    return () => clearTimeout(timer);
  }, [sections, design, page]);

  function applyHistory(next) {
    if (!next) return;
    applyingHistoryRef.current = true;
    setHistory({ past: next.past, future: next.future });
    setSections(next.apply.sections);
    setDesign(next.apply.design);
    setSelection(null);
  }
  const doUndo = () => applyHistory(
    undoHistory(history.past, history.future, { sections, design }));
  const doRedo = () => applyHistory(
    redoHistory(history.past, history.future, { sections, design }));

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y (not while typing in a field —
  // the browser's own text undo wins there).
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
        || e.target?.isContentEditable) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); doRedo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Phase 29: Publish enables on any change, disables once live.
  const dirty = isEditorDirty({ sections, design }, savedSnap);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Phase 34: no expanded-card stack — the panel shows only the
  // selected section, so insert/remove/reorder only remap the
  // selection index through the same operation.
  const remapSelection = (fn) => setSelection((prev) => {
    if (!prev) return prev;
    const sec = fn(prev.sec);
    return sec === null || sec === undefined ? null : { ...prev, sec };
  });
  function deleteSection(i) {
    if (!confirm('এই সেকশনটি মুছে ফেলবেন?')) return;
    setSections((prev) => removeSection(prev, i));
    remapSelection((x) => (x === i ? null : x > i ? x - 1 : x));
    setPlaceholderAt(null);
  }
  const setSectionColor = (color) => {
    if (!selection) return;
    const { sec } = selection;
    setSections((prev) => prev.map((x, i) => {
      if (i !== sec) return x;
      if (x.type === 'design') {
        return { ...x, data: { ...(x.data || {}), color: color || '' } };
      }
      const next = { ...x };
      if (color) next.color = color; else delete next.color;
      return next;
    }));
  };
  const setSectionBg = (bg) => {
    if (!selection) return;
    const { sec } = selection;
    setSections((prev) => prev.map((x, i) => {
      if (i !== sec) return x;
      const next = { ...x };
      if (bg) next.bg = bg; else delete next.bg;
      return next;
    }));
  };
  // Phase 31: right-click in the canvas — Elementor-style menu
  // (Copy / Paste Style / Delete). The browser menu never shows
  // inside the canvas; editor controls (toolbar, placeholder,
  // bottom add area) just close any open menu.
  function onPreviewContextMenu(e) {
    e.preventDefault();
    if (e.target.closest?.('.ws-sec-toolbar, .insert-bar-canvas, .ws-canvas-placeholder, .ws-canvas-bottom-add')) {
      setCtxMenu(null);
      return;
    }
    const secEl = e.target.closest?.('[data-ws-sec]');
    if (!secEl) { setCtxMenu(null); return; }
    const sec = Number(secEl.dataset.wsSec);
    const field = fieldFromEvent(e);
    skipPanelFocusRef.current = true;
    setSelection({ sec, field });
    setPlaceholderAt(null);
    setCtxMenu({
      sec, field,
      x: Math.max(8, Math.min(e.clientX, window.innerWidth - 212)),
      y: Math.max(8, Math.min(e.clientY, window.innerHeight - 212)),
    });
  }
  // Menu closes on outside click, Esc, any scroll, or resize.
  useEffect(() => {
    if (!ctxMenu) return undefined;
    const close = () => setCtxMenu(null);
    const onDown = (e) => { if (!e.target.closest?.('.ws-ctx-menu')) close(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [ctxMenu]);
  function ctxCopy() {
    if (!ctxMenu) return;
    setCopiedStyle(copiedStyleFor(sections[ctxMenu.sec], ctxMenu.field));
    setCtxMenu(null);
  }
  function ctxPasteStyle() {
    if (!ctxMenu || copiedStyle === null) return;
    const { sec, field } = ctxMenu;
    setSections((prev) => applyCopiedStyle(prev, sec, field, copiedStyle));
    setCtxMenu(null);
  }
  // Phase 31b: Duplicate — deep-copies the clicked element's
  // whole section (content, styles, bg) right below the
  // original and selects the copy. Preview re-renders from
  // state instantly; dirty snapshot enables Publish.
  function ctxDuplicate() {
    if (!ctxMenu) return;
    const { sec, field } = ctxMenu;
    setCtxMenu(null);
    setSections((prev) => duplicateSection(prev, sec));
    setSelection({ sec: sec + 1, field });
    setPlaceholderAt(null);
  }
  function ctxDelete() {
    if (!ctxMenu) return;
    const { sec, field } = ctxMenu;
    setCtxMenu(null);
    if (field) setSections((prev) => clearElementField(prev, sec, field));
    else deleteSection(sec); // existing confirm pattern
  }
  function selectFromNavigator(i) {
    setSelection({ sec: i, field: null });
    setPanelTab('content');
    setPlaceholderAt(null);
    if (window.innerWidth <= 900) setMobileView('preview');
    setTimeout(() => {
      previewRef.current?.querySelector(`[data-ws-sec="${i}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }
  function pickLibrary(index, designId) {
    const sec = newDesignSection(designId, product);
    if (!sec) return;
    setSections((p) => {
      const list = [...p];
      list.splice(Math.min(index, list.length), 0, sec);
      return list;
    });
    // Phase 34: the new section becomes the panel's only section.
    setSelection({ sec: index, field: null });
    setPanelTab('content');
    setLibraryAt(null); setPlaceholderAt(null);
  }
  function pickInsert(index, type) {
    setSections((p) => insertSection(p, type, index, product));
    setSelection({ sec: index, field: null });
    setPanelTab('content');
    setCanvasInsertAt(null); setPlaceholderAt(null);
  }
  function dropOn(index) {
    const from = dragFromRef.current;
    if (from === null || from === index) { setDrag(null); setDragOver(null); return; }
    setSections((p) => reorderSection(p, from, index));
    const remapIdx = (x) => {
      if (x === from) return index;
      if (from < index && x > from && x <= index) return x - 1;
      if (from > index && x >= index && x < from) return x + 1;
      return x;
    };
    remapSelection(remapIdx);
    setDrag(null); setDragOver(null);
  }

  // Publish = save live (design only: sections + page design).
  // Product/domain/delivery/URL/checkout settings are saved from
  // the সেটিংস screen and are never touched here.
  async function publish() {
    if (!canPublish({ dirty, saving })) return;
    setSaving(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/pages', {
      method: 'PATCH',
      body: JSON.stringify({ id, sections: cleanSections(sections), design }),
    });
    setSaving(false);
    if (data.page) {
      setPage(data.page);
      setSections(data.page.sections || []);
      setDesign(cleanPageDesign(data.page.design));
      setSavedSnap(JSON.stringify({
        sections: data.page.sections || [],
        design: cleanPageDesign(data.page.design),
      }));
      setMsg('Publish হয়েছে — পাবলিক পেজে এখনই দেখা যাচ্ছে।');
    } else {
      setErrMsg(data.error || 'Publish করা যায়নি। আবার চেষ্টা করুন।');
    }
  }

  if (page === undefined) {
    return <div className="editor-fullscreen-pad"><SkeletonPage /></div>;
  }
  if (page === null) {
    return (
      <div className="editor-fullscreen-pad">
        <div className="page-head">
          <h1 className="page-title">পেজ পাওয়া যায়নি</h1>
        </div>
        <p className="admin-empty">এই পেজটি নেই, অথবা এটি আপনার অ্যাকাউন্টের নয়।</p>
        <Link href="/dashboard/pages" className="dash-btn alt">← পেজের তালিকায় ফিরুন</Link>
      </div>
    );
  }

  // Live-preview products/delivery follow the SAVED page settings
  // (সেটিংস screen owns them; the editor only designs).
  const previewProducts = orderableProducts(page, products).map(publicProduct);
  const selectedSection = selection ? sections[selection.sec] : null;

  return (
    <div className="editor-fullscreen">
      {/* Phase 34: sticky top bar — eye preview + Publish stay
          visible at the top while the panel/canvas scroll inside
          the fullscreen layout. No unpublished-changes text (owner): the
          Publish button's disabled/enabled state says it. */}
      <div className="page-head editor-topbar">
        <Link href="/dashboard/pages" className="edit-btn editor-back-btn"
          title="পেজের তালিকায় ফিরুন" aria-label="পেজের তালিকায় ফিরুন">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <h1 className="page-title editor-title">পেজ এডিটর — {page.title}</h1>
        <button type="button"
          className={`edit-btn editor-design-btn${!selectedSection ? ' on' : ''}`}
          aria-pressed={!selectedSection} title="পেজের ডিজাইন"
          aria-label="পেজের ডিজাইন"
          onClick={() => { setSelection(null); setMobileView('edit'); }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1" fill="currentColor"/><circle cx="12" cy="7.5" r="1" fill="currentColor"/><circle cx="15.5" cy="10" r="1" fill="currentColor"/><path d="M12 21a2.5 2.5 0 0 1 2.5-2.5H17a4 4 0 0 0 4-4"/></svg>
          <span className="editor-design-btn-label">পেজের ডিজাইন</span>
        </button>
        <span className="editor-topbar-actions">
          <button type="button" className="edit-btn editor-undo-btn"
            onClick={doUndo} disabled={!history.past.length}
            title="আগের অবস্থায় ফিরুন (Ctrl+Z)" aria-label="Undo">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>
          </button>
          <button type="button" className="edit-btn editor-undo-btn"
            onClick={doRedo} disabled={!history.future.length}
            title="আবার করুন (Ctrl+Shift+Z)" aria-label="Redo">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>
          </button>
          <a className="edit-btn editor-preview-btn" href={`/s/${page.slug}`}
            target="_blank" rel="noreferrer" title="ফুল পেজ প্রিভিউ (নতুন ট্যাব)"
            aria-label="ফুল পেজ প্রিভিউ (নতুন ট্যাব)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
          </a>
          <button type="button" className="cta-btn add-btn editor-publish-btn"
            onClick={publish} disabled={!canPublish({ dirty, saving })}>
            {saving ? <BusyText>Publish হচ্ছে…</BusyText> : 'Publish করুন'}
          </button>
        </span>
      </div>
      {msg && <p className="save-ok editor-msg">{msg}</p>}
      {errMsg && <p className="form-error editor-msg">{errMsg}</p>}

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
          {selectedSection ? (
            /* Phase 34: ONLY the clicked section's editing —
               General/Style tabs, its remaining fields and its
               own controls. No other section cards below. */
            <ElementPanel section={selectedSection}
              sectionIndex={selection.sec} sectionCount={sections.length}
              fieldKey={selection.field}
              panelTab={panelTab} setPanelTab={setPanelTab}
              onFieldChange={setElementField} onStyleChange={setElementStyle}
              onLinkChange={setElementLink} onSocialLinkChange={setSocialLink} onSectionBgChange={setSectionBg}
              onSectionColorChange={setSectionColor}
              onSectionDataChange={(data) => setSections((prev) => setSectionData(prev, selection.sec, data))}
              onClassicFieldChange={(key, v) => updateField(selection.sec, key, v)}
              checkoutHeader={cleanPageSettings(design.pageSettings).checkoutHeader}
              onCheckoutHeaderChange={(checkoutHeader) => setDesign((prev) => ({
                ...prev,
                pageSettings: {
                  ...cleanPageSettings(prev.pageSettings),
                  checkoutHeader,
                },
              }))}
              onMoveSection={(dir) => {
                const j = selection.sec + dir;
                if (j < 0 || j >= sections.length) return;
                setSections((p) => moveSection(p, selection.sec, dir));
                setSelection({ sec: j, field: selection.field });
              }}
              onToggleHidden={() => setSections((p) => toggleSectionHidden(p, selection.sec))}
              onDeleteSection={() => deleteSection(selection.sec)}
              onDragStart={(e) => { setDrag(selection.sec); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(selection.sec)); } catch {} }}
              onDragEnd={() => { setDrag(null); setDragOver(null); }}
              onClose={() => setSelection(null)} panelRef={panelRef} />
          ) : (
            /* Nothing selected: page design (theme colour / page
               width / font / button) + a compact jump list. The
               Navigator List in the canvas does the same jump. */
            <>
              <PageDesignCard design={design} onChange={(next) => {
                // Phase 36 (owner): changing the page theme colour
                // recolours the WHOLE page — clear per-section
                // colour overrides so nothing stays on the old theme.
                if (next.themeColor !== design.themeColor) {
                  setSections((prev) => prev.map((x) => {
                    if (x.type === 'design') {
                      return x.data?.color ? { ...x, data: { ...x.data, color: '' } } : x;
                    }
                    if (!x.color) return x;
                    const copy = { ...x }; delete copy.color; return copy;
                  }));
                }
                setDesign(next);
              }} />
              <div className="settings-group ws-section-jump">
                <h2 className="section-title">সেকশনসমূহ</h2>
                {sections.map((s, i) => (
                  <button key={i} type="button"
                    className={`ws-section-jump-item${s.hidden ? ' off' : ''}`}
                    onClick={() => {
                      setSelection({ sec: i, field: null });
                      setPanelTab('content');
                    }}>
                    <span className="sec-num" aria-hidden="true">{i + 1}</span>
                    <span className="ws-section-jump-name">{sectionDisplayName(s)}</span>
                    {s.hidden && <span className="muted">বন্ধ</span>}
                  </button>
                ))}
                {sections.length === 0 && (
                  <p className="admin-empty">কোনো সেকশন নেই — প্রিভিউয়ের নিচের + বাটনে প্রথম সেকশনটি যোগ করুন।</p>
                )}
              </div>
            </>
          )}
        </div>

        <div className="editor-preview editor-pane-preview">
          <div className="settings-group editor-preview-card">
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
                <button type="button" className="edit-btn ws-list-btn"
                  aria-expanded={navOpen} onClick={() => setNavOpen((v) => !v)}
                  title="সেকশনের লিস্ট" aria-label="সেকশনের লিস্ট">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="3.5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="3.5" cy="18" r="1.3" fill="currentColor" stroke="none"/></svg>
                  List
                </button>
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
              onContextMenu={onPreviewContextMenu}
              onSubmitCapture={(e) => e.preventDefault()}
              onClickCapture={(e) => {
                const a = e.target.closest?.('a');
                if (a && !a.getAttribute('href')?.startsWith('#')) e.preventDefault();
                if (e.target.closest?.('.insert-bar-canvas, .ws-sec-toolbar, .ws-navigator')) return; // editor controls
                onPreviewClick(e);
              }}>
              <div className="live-preview-canvas">
              <PageShell templateId={page.templateId} shopName={page.title} design={design}>
                {/* Phase 29c (owner, Elementor): NO always-visible
                    bars between sections. Clicking a section shows
                    the floating + / ::: / × toolbar on top of it;
                    only the very bottom (after the last section)
                    keeps a standalone add area. */}
                {sections.map((section, i) => (
                  !section.hidden && (
                    <div key={i} data-ws-sec={i}
                      className={`ws-sec-wrap${selection?.sec === i ? ' ws-sec-selected' : ''}${dragOver === i && dragFrom !== null && dragFrom !== i ? ' ws-sec-dragover' : ''}`}
                      onDragOver={(e) => { if (dragFromRef.current !== null) { e.preventDefault(); setDragOver(i); } }}
                      onDrop={(e) => { e.preventDefault(); dropOn(i); }}>
                      {selection?.sec === i && (
                        <SectionToolbar index={i} addActive={placeholderAt === i}
                          onToggleAdd={() => {
                            const next = placeholderAt === i ? null : i;
                            setPlaceholderAt(next); setCanvasInsertAt(null);
                            if (next !== null) setTimeout(() => previewRef.current
                              ?.querySelector('.ws-canvas-placeholder')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
                          }}
                          onDelete={() => deleteSection(i)}
                          onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch {} }}
                          onDragEnd={() => { setDrag(null); setDragOver(null); }} />
                      )}
                      <SectionRenderer index={i} section={section} edit
                        page={{ ...page, sections, design }}
                        product={previewProducts[0] || null}
                        products={previewProducts}
                        capture={{ enabled: false, delaySeconds: 0 }}
                        delivery={getPageDelivery(page)}
                        theme={getTheme(page.templateId)}
                        contact={{ phone: '', whatsapp: '' }} />
                    </div>
                  )
                )).flatMap((node, i) => placeholderAt === i ? [(
                  <div key={`ph-${i}`} className="ws-canvas-placeholder">
                    <InsertBar canvas open={canvasInsertAt === i}
                      onToggle={() => setCanvasInsertAt(canvasInsertAt === i ? null : i)}
                      onPick={(t) => pickInsert(i, t)}
                      onLibrary={() => setLibraryAt(i)} />
                  </div>
                ), node] : [node])}
                <div className="ws-canvas-bottom-add">
                  <InsertBar canvas open={canvasInsertAt === sections.length}
                    onToggle={() => setCanvasInsertAt(canvasInsertAt === sections.length ? null : sections.length)}
                    onPick={(t) => pickInsert(sections.length, t)}
                    onLibrary={() => setLibraryAt(sections.length)} />
                </div>
              </PageShell>
              </div>
            </div>
            {navOpen && (
              <NavigatorPanel sections={sections} selection={selection}
                onSelect={selectFromNavigator}
                onToggleHidden={(i) => setSections((prev) => toggleSectionHidden(prev, i))}
                onClose={() => setNavOpen(false)}
                dragFrom={dragFrom} dragOver={dragOver}
                onDragStart={(e, i) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch {} }}
                onDragEnd={() => { setDrag(null); setDragOver(null); }}
                onDragOver={(e, i) => { if (dragFromRef.current !== null) { e.preventDefault(); setDragOver(i); } }}
                onDrop={dropOn} />
            )}
          </div>
        </div>
      </div>

      {ctxMenu && (
        <div className="ws-ctx-menu" role="menu" aria-label="এলিমেন্ট অপশন"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onContextMenu={(e) => e.preventDefault()}>
          <button type="button" role="menuitem" onClick={ctxCopy}>Copy</button>
          <button type="button" role="menuitem" onClick={ctxPasteStyle}
            disabled={copiedStyle === null}>Paste Style</button>
          <button type="button" role="menuitem" onClick={ctxDuplicate}>Duplicate</button>
          <button type="button" role="menuitem" className="danger"
            onClick={ctxDelete}>Delete</button>
        </div>
      )}

      {libraryAt !== null && (
        <SectionLibraryModal onClose={() => setLibraryAt(null)}
          onPick={(designId) => pickLibrary(libraryAt, designId)} />
      )}

    </div>
  );
}
