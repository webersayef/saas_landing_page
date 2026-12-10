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
import { getPageDelivery } from '@/lib/checkout';
import MediaPicker from '@/components/MediaPicker';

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
      if (k === 'price' || k === 'oldPrice' || k === 'countdownHours') data[k] = Number(v) || 0;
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
        {fieldKey === 'images' && (
          <>
            <button type="button" className="btn secondary small" style={{ marginTop: 6 }}
              onClick={() => setPickerOpen(true)}>🖼️ মিডিয়া থেকে বাছুন</button>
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
      {fieldKey === 'imageUrl' && kind === 'text' && (
        <>
          <button type="button" className="btn secondary small" style={{ marginTop: 6 }}
            onClick={() => setPickerOpen(true)}>🖼️ মিডিয়া থেকে বাছুন</button>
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
    <div className="card">
      <h3 style={{ marginTop: 0 }}>পেজে সংযুক্ত প্রোডাক্ট</h3>
      <p className="muted" style={{ marginTop: 0 }}>
        এখানে প্রোডাক্ট সংযুক্ত করলে পাবলিক পেজে শুধু এই প্রোডাক্টগুলোই দেখা যাবে এবং
        কাস্টমার অর্ডার ফর্মে এগুলোর মধ্য থেকে বেছে নিতে পারবে। তালিকা খালি রাখলে
        পেজের একক প্রোডাক্টটিই (থাকলে) বিক্রি হবে। পরিবর্তন "সেভ করুন" বাটনে সেভ হয়।
      </p>
      {attachedProducts.length === 0 && (
        <p className="muted">এখনো কোনো প্রোডাক্ট সংযুক্ত নেই — পেজটি একক প্রোডাক্ট মোডে আছে।</p>
      )}
      {attachedProducts.map((p, i) => (
        <div key={p.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #eee' }}>
          {(p.images?.[0] || p.imageUrl)
            ? <img src={p.images?.[0] || p.imageUrl} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 8 }} />
            : <span style={{ fontSize: 22 }}>🛍️</span>}
          <span style={{ flex: 1 }}>
            <b>{p.name}</b> <span className="muted">— ৳{p.price}</span>
            {p.status === 'hidden' && <span className="chip chip-warn">লুকানো — পেজে দেখা যাবে না</span>}
          </span>
          <button type="button" className="btn secondary small" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
          <button type="button" className="btn secondary small" disabled={i === attachedProducts.length - 1} onClick={() => move(i, 1)}>↓</button>
          <button type="button" className="btn danger small" onClick={() => onChange(attached.filter((x) => x !== p.id))}>সরান</button>
        </div>
      ))}
      {unattached.length > 0 && (
        <p style={{ marginBottom: 0 }}>
          <select id="attach-product-select" defaultValue="">
            <option value="">— প্রোডাক্ট বাছুন —</option>
            {unattached.map((p) => <option key={p.id} value={p.id}>{p.name} — ৳{p.price}</option>)}
          </select>{' '}
          <button type="button" className="btn secondary small" onClick={() => {
            const sel = document.getElementById('attach-product-select');
            if (sel && sel.value) { onChange([...attached, sel.value]); sel.value = ''; }
          }}>＋ সংযুক্ত করুন</button>
        </p>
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
    <div className="card">
      <h3 style={{ marginTop: 0 }}>ডেলিভারি ও চেকআউট</h3>
      <p className="muted" style={{ marginTop: 0 }}>
        এই পেজের চেকআউটে ডেলিভারি চার্জ এখান থেকেই যাবে। পরিবর্তন
        "সেভ করুন" বাটনে সেভ হয়।
      </p>
      <div className="form-grid">
        <div>
          <label>ঢাকার ভিতরে চার্জ (৳)</label>
          <input type="number" min="0" value={delivery.inside}
            onChange={(e) => onChange({ ...delivery, inside: num(e.target.value) })} />
        </div>
        <div>
          <label>ঢাকার বাইরে চার্জ (৳)</label>
          <input type="number" min="0" value={delivery.outside}
            onChange={(e) => onChange({ ...delivery, outside: num(e.target.value) })} />
        </div>
      </div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600 }}>
        <input type="checkbox" style={{ width: 'auto' }} checked={!!fd.enabled}
          onChange={(e) => setFd({ enabled: e.target.checked })} />
        ফ্রি ডেলিভারি অফার চালু করুন
      </label>
      {fd.enabled && (
        <>
          <div className="form-grid">
            <div>
              <label>ফ্রি ডেলিভারির ধরন</label>
              <select value={fd.type} onChange={(e) => setFd({ type: e.target.value })}>
                <option value="qty">পরিমাণ অনুযায়ী (কয়টি প্রোডাক্ট)</option>
                <option value="amount">টাকার পরিমাণ অনুযায়ী (সাবটোটাল)</option>
                <option value="product">নির্দিষ্ট প্রোডাক্ট কিনলে</option>
              </select>
            </div>
            {fd.type !== 'product' && (
              <div>
                <label>{fd.type === 'amount' ? 'কমপক্ষে কত টাকার অর্ডার (৳)' : 'কমপক্ষে কয়টি প্রোডাক্ট'}</label>
                <input type="number" min="0" value={fd.threshold}
                  onChange={(e) => setFd({ threshold: num(e.target.value) })} />
              </div>
            )}
          </div>
          {fd.type === 'product' && (
            <div>
              <label>যে প্রোডাক্টগুলোতে ফ্রি ডেলিভারি</label>
              {products.length === 0 && <p className="muted">আগে প্রোডাক্ট যোগ করুন।</p>}
              {products.map((p) => (
                <label key={p.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 500 }}>
                  <input type="checkbox" style={{ width: 'auto' }}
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

export default function EditPage({ params }) {
  const { id } = use(params);
  const [page, setPage] = useState(undefined); // undefined = loading, null = not found
  const [product, setProduct] = useState(null);
  const [products, setProducts] = useState([]);
  const [attached, setAttached] = useState([]);
  const [delivery, setDelivery] = useState(null);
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
        setAttached(Array.isArray(found.productIds) ? found.productIds : []);
        const eff = getPageDelivery(found);
        setDelivery({
          inside: eff.areas[0].charge, outside: eff.areas[1].charge,
          freeDelivery: eff.freeDelivery,
        });
        const pr = await api('/api/me/products');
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

  async function save() {
    setSaving(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/pages', {
      method: 'PATCH',
      body: JSON.stringify({
        id, title: title.trim(), sections: cleanSections(sections), productIds: attached,
        delivery,
      }),
    });
    setSaving(false);
    if (data.page) {
      setSections(data.page.sections || []);
      setTitle(data.page.title || '');
      setAttached(Array.isArray(data.page.productIds) ? data.page.productIds : []);
      const eff = getPageDelivery(data.page);
      setDelivery({
        inside: eff.areas[0].charge, outside: eff.areas[1].charge,
        freeDelivery: eff.freeDelivery,
      });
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

      <AttachCard products={products} attached={attached} onChange={setAttached} />

      {delivery && (
        <DeliveryCard products={products} delivery={delivery} onChange={setDelivery} />
      )}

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
