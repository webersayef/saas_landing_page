'use client';
// Visual page editor: section list (add / delete / reorder / hide), per-field
// content editing, and a live preview of the real public page in an iframe.
// All list operations come from lib/page-sections.js (shared with the API's
// server-side sanitiser); saving goes through PATCH /api/me/pages, which is
// tenant-scoped — only the owner can save.
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { SECTIONS, SECTION_TYPES } from '@/lib/templates';
import {
  addSection, removeSection, moveSection, toggleSectionHidden, setSectionData,
} from '@/lib/page-sections';
import { dnsInstructionsFor } from '@/lib/custom-domain';

async function api(path, opts) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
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
};

// How a field is edited: explicit by section type + key, else by value shape.
function fieldKind(sectionType, key, value) {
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
      if (k === 'price' || k === 'oldPrice') data[k] = Number(v) || 0;
    }
    return { ...s, data };
  });
}

function FieldEditor({ sectionType, fieldKey, value, onChange }) {
  const kind = fieldKind(sectionType, fieldKey, value);
  const label = FIELD_LABELS[fieldKey] || fieldKey;

  if (kind === 'checkbox') {
    return (
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600 }}>
        <input type="checkbox" style={{ width: 'auto' }} checked={!!value}
          onChange={(e) => onChange(e.target.checked)} /> {label}
      </label>
    );
  }
  if (kind === 'lines') {
    const lines = Array.isArray(value) ? value : [];
    return (
      <div>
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
      <div>
        <label>{kind === 'reviews' ? 'রিভিউসমূহ' : 'প্রশ্নোত্তরসমূহ'}</label>
        {items.map((it, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <input value={it[keys[0]] || ''} placeholder={labels[0]}
                onChange={(e) => setItem(i, keys[0], e.target.value)} />
              <input value={it[keys[1]] || ''} placeholder={labels[1]} style={{ marginTop: 6 }}
                onChange={(e) => setItem(i, keys[1], e.target.value)} />
            </div>
            <button type="button" className="btn danger small"
              onClick={() => onChange(items.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button type="button" className="btn secondary small"
          onClick={() => onChange([...items, { [keys[0]]: '', [keys[1]]: '' }])}>
          + আরেকটি যোগ করুন
        </button>
      </div>
    );
  }
  return (
    <div>
      <label>{label}</label>
      <input type={kind === 'number' ? 'number' : 'text'} value={value ?? ''}
        onChange={(e) => onChange(kind === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />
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
    <div className="card">
      <h3 style={{ marginTop: 0 }}>কাস্টম ডোমেইন</h3>
      {!cd ? (
        <form onSubmit={attach}>
          <p className="muted" style={{ marginTop: 0 }}>
            নিজের কেনা ডোমেইনে এই পেজটি চালান — যেমন yourshop.com। ফ্রি সাবডোমেইন
            (নাম.funnelbd.com) আগের মতোই থাকবে।
          </p>
          <label>আপনার ডোমেইন</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input value={input} onChange={(e) => setInput(e.target.value)}
              placeholder="yourshop.com" style={{ flex: 1, minWidth: 200 }} />
            <button className="btn" type="submit" disabled={busy || !input.trim()}>
              {busy ? 'যোগ হচ্ছে…' : 'ডোমেইন যোগ করুন'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p style={{ marginTop: 0 }}>
            <b>{cd.hostname}</b>
            {cd.status === 'active'
              ? <span className="chip chip-ok">সক্রিয়</span>
              : <span className="chip chip-warn">অপেক্ষমাণ — DNS যাচাই বাকি</span>}
          </p>
          <p className="muted">
            আপনার ডোমেইনের রেজিস্ট্রারে (যেখান থেকে ডোমেইন কিনেছেন) এই DNS রেকর্ডগুলো বসান:
          </p>
          <table>
            <thead><tr><th>টাইপ</th><th>নাম (Name)</th><th>মান (Value)</th><th></th></tr></thead>
            <tbody>
              {instructions.records.map((r, i) => (
                <tr key={i}><td><b>{r.type}</b></td><td>{r.name}</td><td>{r.value}</td><td className="muted">{r.note}</td></tr>
              ))}
            </tbody>
          </table>
          {!vercelAuto && (
            <p className="muted">
              নোট: DNS বসানোর পর ডোমেইনটি সার্ভারে চালু হতে কিছুটা সময় লাগতে পারে —
              দেরি হলে সাপোর্টে জানান।
            </p>
          )}
          {cd.lastCheckedAt && (
            <p className="muted">সর্বশেষ যাচাই: {new Date(cd.lastCheckedAt).toLocaleString('bn-BD')}</p>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={verify} disabled={busy}>
              {busy ? 'যাচাই হচ্ছে…' : 'যাচাই করুন'}
            </button>
            {cd.status === 'active' && (
              <a className="btn secondary" href={`https://${cd.hostname}`} target="_blank" rel="noreferrer">ডোমেইনে দেখুন ↗</a>
            )}
            <button type="button" className="btn danger" onClick={removeDomain} disabled={busy}>ডোমেইন সরান</button>
          </div>
        </>
      )}
      {msg && <p className="ok">{msg}</p>}
      {errMsg && <p className="error">{errMsg}</p>}
    </div>
  );
}

export default function EditPage({ params }) {
  const { id } = use(params);
  const [page, setPage] = useState(undefined); // undefined = loading, null = not found
  const [product, setProduct] = useState(null);
  const [title, setTitle] = useState('');
  const [sections, setSections] = useState([]);
  const [newType, setNewType] = useState(SECTION_TYPES[0]);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => {
    (async () => {
      const p = await api('/api/me/pages');
      const found = (p.pages || []).find((x) => x.id === id) || null;
      setPage(found);
      if (found) {
        setTitle(found.title || '');
        setSections(found.sections || []);
        if (found.productId) {
          const pr = await api('/api/me/products');
          setProduct((pr.products || []).find((x) => x.id === found.productId) || null);
        }
      }
    })();
  }, [id]);

  const updateField = (i, key, value) =>
    setSections((prev) => setSectionData(prev, i, { ...(prev[i]?.data || {}), [key]: value }));

  async function save() {
    setSaving(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/pages', {
      method: 'PATCH',
      body: JSON.stringify({ id, title: title.trim(), sections: cleanSections(sections) }),
    });
    setSaving(false);
    if (data.page) {
      setSections(data.page.sections || []);
      setTitle(data.page.title || '');
      setMsg('✅ সেভ হয়েছে — পাবলিক পেজে এখনই দেখা যাচ্ছে।');
      setPreviewKey((k) => k + 1);
    } else {
      setErrMsg(data.error || 'সেভ করা যায়নি। আবার চেষ্টা করুন।');
    }
  }

  if (page === undefined) return <p className="muted">লোড হচ্ছে…</p>;
  if (page === null) {
    return (
      <>
        <h1>পেজ পাওয়া যায়নি</h1>
        <p className="muted">এই পেজটি নেই, অথবা এটি আপনার অ্যাকাউন্টের নয়।</p>
        <Link href="/dashboard/pages" className="btn secondary">← পেজের তালিকায় ফিরুন</Link>
      </>
    );
  }

  return (
    <>
      <p style={{ marginTop: 0 }}><Link href="/dashboard/pages">← আমার পেজ</Link></p>
      <h1 style={{ marginTop: 4 }}>পেজ এডিটর</h1>

      <div className="card">
        <label>পেজের টাইটেল</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
        <p className="muted" style={{ marginBottom: 0 }}>
          লাইভ লিংক: <a href={`/s/${page.slug}`} target="_blank" rel="noreferrer">/s/{page.slug}</a>
        </p>
      </div>

      <DomainCard pageId={page.id} initial={page.customDomain || null} />

      <div className="editor-layout">
        <div>
          {sections.map((s, i) => (
            <div className="card" key={i} style={s.hidden ? { opacity: 0.62 } : undefined}>
              <div className="sec-head">
                <b>{SECTIONS[s.type]?.name || s.type}</b>
                {s.hidden && <span className="muted">(লুকানো আছে)</span>}
                <span className="sec-actions">
                  <button type="button" className="btn secondary small" title="উপরে নিন"
                    disabled={i === 0} onClick={() => setSections((p) => moveSection(p, i, -1))}>↑</button>
                  <button type="button" className="btn secondary small" title="নিচে নিন"
                    disabled={i === sections.length - 1} onClick={() => setSections((p) => moveSection(p, i, 1))}>↓</button>
                  <button type="button" className="btn secondary small"
                    onClick={() => setSections((p) => toggleSectionHidden(p, i))}>
                    {s.hidden ? 'দেখান' : 'লুকান'}
                  </button>
                  <button type="button" className="btn danger small"
                    onClick={() => { if (confirm('এই সেকশনটি মুছে ফেলবেন?')) setSections((p) => removeSection(p, i)); }}>
                    মুছুন
                  </button>
                </span>
              </div>
              {Object.entries(s.data || {}).map(([key, value]) => (
                <FieldEditor key={key} sectionType={s.type} fieldKey={key} value={value}
                  onChange={(v) => updateField(i, key, v)} />
              ))}
            </div>
          ))}

          <div className="card">
            <h3 style={{ marginTop: 0 }}>নতুন সেকশন যোগ করুন</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select value={newType} onChange={(e) => setNewType(e.target.value)} style={{ flex: 1, minWidth: 180 }}>
                {SECTION_TYPES.map((t) => <option key={t} value={t}>{SECTIONS[t].name}</option>)}
              </select>
              <button type="button" className="btn"
                onClick={() => setSections((p) => addSection(p, newType, product))}>
                + সেকশন যোগ করুন
              </button>
            </div>
          </div>

          <div className="card" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={save} disabled={saving}>
              {saving ? 'সেভ হচ্ছে…' : '💾 সেভ করুন'}
            </button>
            {msg && <span className="ok">{msg}</span>}
            {errMsg && <span className="error">{errMsg}</span>}
          </div>
        </div>

        <div className="editor-preview">
          <div className="card" style={{ padding: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <b style={{ marginRight: 'auto' }}>লাইভ প্রিভিউ</b>
              <button type="button" className="btn secondary small" onClick={() => setPreviewKey((k) => k + 1)}>↻ রিফ্রেশ</button>
              <a className="btn secondary small" href={`/s/${page.slug}`} target="_blank" rel="noreferrer">নতুন ট্যাবে ↗</a>
            </div>
            <iframe key={previewKey} src={`/s/${page.slug}`} title="পেজ প্রিভিউ" />
            <p className="muted" style={{ margin: '8px 0 0', fontSize: 13 }}>
              প্রিভিউতে সেভ করা অবস্থাটাই দেখা যায় — বদল করে সেভ করলেই এখানে আপডেট হবে।
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
