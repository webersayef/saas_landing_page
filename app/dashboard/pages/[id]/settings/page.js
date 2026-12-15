'use client';
// Phase 29 — per-page সেটিংস, opened from the page list (NOT inside
// the design editor — Elementor's Page Settings separation):
//   প্রোডাক্ট      — attach products, variation on/off per product,
//                   single vs multiple product selection
//   ডোমেইন কানেক্ট — free subdomain + custom domain (moved here)
//   ডেলিভারি চার্জ — area charges + free-delivery rule (moved here)
//   URL           — page title + slug
//   চেকআউট ফর্ম   — field builder: নাম/ফোন/ঠিকানা defaults + custom
//                   fields, label/placeholder/on-off/required/reorder
// ONE single Save button persists everything (PATCH /api/me/pages).
// Domain attach/verify keep their own action buttons inside
// DomainCard — those are DNS actions, not a second Save.
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { getPageDelivery } from '@/lib/checkout';
import { cleanPageDesign } from '@/lib/page-design';
import { getPageSettings, BUILTIN_FIELD_IDS } from '@/lib/page-settings';
import { subdomainHost, subdomainUrl, isAsciiSlug } from '@/lib/page-links';
import { AttachCard, DeliveryCard } from '@/components/PageSettingsCards';
import DomainCard from '@/components/DomainCard';
import CopyLink from '@/components/CopyLink';
import { SkeletonPage, BusyText } from '@/components/Skeleton';

async function api(path, opts) {
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

const TABS = [
  { id: 'products', label: 'প্রোডাক্ট' },
  { id: 'domain', label: 'ডোমেইন কানেক্ট' },
  { id: 'delivery', label: 'ডেলিভারি চার্জ' },
  { id: 'url', label: 'URL' },
  { id: 'checkout', label: 'চেকআউট ফর্ম' },
];

// Checkout form builder (WooCommerce checkout-field-editor model):
// built-in + custom fields in one list; each field's title and
// placeholder are editable, with on/off + required toggles and
// ↑/↓ reorder. Custom fields can be added and deleted; built-ins
// can only be switched off.
function CheckoutFieldsCard({ fields, onChange }) {
  const setField = (i, patch) =>
    onChange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  function move(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= fields.length) return;
    const next = [...fields];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }
  function addField() {
    const id = `field-${Date.now().toString(36)}`;
    onChange([...fields, {
      id, label: 'নতুন ফিল্ড', placeholder: '', enabled: true, required: false,
    }]);
  }
  return (
    <div className="settings-group">
      <h2 className="section-title">চেকআউট ফর্মের ফিল্ড</h2>
      <p className="settings-note">
        কাস্টমার অর্ডারের সময় যে ফিল্ডগুলো পূরণ করবে। টাইটেল ও placeholder বদলানো যাবে,
        ফিল্ড চালু/বন্ধ ও আবশ্যক করা যাবে, ↑ ↓ দিয়ে ক্রম বদলানো যাবে।
        কাস্টম ফিল্ডের মান অর্ডারের সঙ্গেই সেভ হবে।
      </p>
      {fields.map((f, i) => {
        const builtin = BUILTIN_FIELD_IDS.includes(f.id);
        return (
          <div key={f.id} className={`checkout-field-row${f.enabled ? '' : ' off'}`}>
            <div className="checkout-field-main">
              <div className="field">
                <label>ফিল্ডের টাইটেল {builtin && <span className="active-badge on">ডিফল্ট</span>}</label>
                <input value={f.label} onChange={(e) => setField(i, { label: e.target.value })} />
              </div>
              <div className="field">
                <label>Placeholder</label>
                <input value={f.placeholder}
                  onChange={(e) => setField(i, { placeholder: e.target.value })} />
              </div>
              <div className="checkout-field-toggles">
                <label className="sec-toggle" title={f.enabled ? 'বন্ধ করুন' : 'চালু করুন'}>
                  <input type="checkbox" checked={f.enabled}
                    aria-label={`${f.label} চালু/বন্ধ`}
                    onChange={(e) => setField(i, { enabled: e.target.checked })} />
                  <span className="sec-toggle-track" aria-hidden="true" />
                </label>
                <span>চালু</span>
                <label className="check-row">
                  <input type="checkbox" checked={f.required} disabled={!f.enabled}
                    onChange={(e) => setField(i, { required: e.target.checked })} />
                  আবশ্যক
                </label>
              </div>
            </div>
            <div className="checkout-field-actions">
              <button type="button" className="edit-btn" title="উপরে নিন" aria-label="উপরে নিন"
                disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="edit-btn" title="নিচে নিন" aria-label="নিচে নিন"
                disabled={i === fields.length - 1} onClick={() => move(i, 1)}>↓</button>
              {!builtin && (
                <button type="button" className="danger-btn"
                  onClick={() => onChange(fields.filter((_, j) => j !== i))}>মুছুন</button>
              )}
            </div>
          </div>
        );
      })}
      <button type="button" className="edit-btn" onClick={addField}>＋ নতুন ফিল্ড যোগ করুন</button>
    </div>
  );
}

export default function PageSettingsPage({ params }) {
  const { id } = use(params);
  const [page, setPage] = useState(undefined); // undefined = loading, null = not found
  const [products, setProducts] = useState([]);
  const [tab, setTab] = useState('products');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [attached, setAttached] = useState([]);
  const [delivery, setDelivery] = useState(null);
  const [design, setDesign] = useState(() => cleanPageDesign(null));
  const [settings, setSettings] = useState(null);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('tab');
    if (wanted && TABS.some((t) => t.id === wanted)) setTab(wanted);
  }, []);

  useEffect(() => {
    (async () => {
      const [p, pr] = await Promise.all([api('/api/me/pages'), api('/api/me/products')]);
      const found = (p.pages || []).find((x) => x.id === id) || null;
      setPage(found);
      setProducts(pr.products || []);
      if (found) {
        setTitle(found.title || '');
        setSlug(found.slug || '');
        setAttached(Array.isArray(found.productIds) ? found.productIds : []);
        setDesign(cleanPageDesign(found.design));
        setSettings(getPageSettings(found));
        const eff = getPageDelivery(found);
        setDelivery({
          inside: eff.areas[0].charge, outside: eff.areas[1].charge,
          freeDelivery: eff.freeDelivery,
        });
      }
    })();
  }, [id]);

  async function save() {
    setSaving(true); setMsg(''); setErrMsg('');
    const data = await api('/api/me/pages', {
      method: 'PATCH',
      body: JSON.stringify({
        id, title: title.trim(), slug: slug.trim(),
        productIds: attached, delivery,
        design: { ...design, pageSettings: settings },
      }),
    });
    setSaving(false);
    if (data.page) {
      setPage(data.page);
      setTitle(data.page.title || '');
      setSlug(data.page.slug || '');
      setAttached(Array.isArray(data.page.productIds) ? data.page.productIds : []);
      setDesign(cleanPageDesign(data.page.design));
      setSettings(getPageSettings(data.page));
      const eff = getPageDelivery(data.page);
      setDelivery({
        inside: eff.areas[0].charge, outside: eff.areas[1].charge,
        freeDelivery: eff.freeDelivery,
      });
      setMsg('সেভ হয়েছে — পাবলিক পেজে এখনই প্রযোজ্য।');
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

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">পেজ সেটিংস — {page.title}</h1>
        <Link className="dash-btn alt" href="/dashboard/pages">← আমার পেজ</Link>
      </div>
      {msg && <p className="save-ok">{msg}</p>}
      {errMsg && <p className="form-error">{errMsg}</p>}

      <div className="lp-tabs" role="tablist" aria-label="পেজ সেটিংসের বিভাগ">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`lp-tab${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* All tabs stay mounted (hidden off-tab) so switching tabs
          never loses unsaved edits; the single Save below persists
          every tab at once. */}
      <div hidden={tab !== 'products'}>
        {settings && (
          <AttachCard products={products} attached={attached} onChange={setAttached}
            selectionMode={settings.selectionMode}
            onSelectionMode={(m) => setSettings({ ...settings, selectionMode: m })}
            variationOffIds={settings.variationOffIds}
            onVariationOff={(ids) => setSettings({ ...settings, variationOffIds: ids })} />
        )}
      </div>

      <div hidden={tab !== 'domain'}>
        <section className="settings-group">
          <h2 className="section-title">ফ্রি সাবডোমেইন লিংক</h2>
          <p className="settings-note">
            এই লিংকটাই কাস্টমারকে দিন — অ্যাড, ফেসবুক পোস্ট বা WhatsApp-এ
            পেস্ট করলেই পেজ খুলবে। আলাদা করে কিছু সেটআপ করতে হবে না।
          </p>
          <CopyLink url={subdomainUrl(page.slug)} label={subdomainHost(page.slug)} />
          {!isAsciiSlug(page.slug) && (
            <p className="slug-warn">
              এই পেজের লিংকের নাম বাংলায়, তাই সাবডোমেইনটা ব্রাউজারে
              কুৎসিত (xn--…) দেখাবে — লিংক কাজ করবে, তবে URL ট্যাব থেকে
              ইংরেজি লিংক-নাম (যেমন hijab) দিলে সুন্দর সাবডোমেইন পাবেন।
            </p>
          )}
          <p className="settings-note">
            পুরনো /s/{page.slug} লিংকটাও ব্যাকআপ হিসেবে কাজ করবে।
          </p>
        </section>
        <DomainCard pageId={page.id} initial={page.customDomain || null} />
      </div>

      <div hidden={tab !== 'delivery'}>
        {delivery && (
          <DeliveryCard products={products} delivery={delivery} onChange={setDelivery} />
        )}
      </div>

      <div hidden={tab !== 'url'}>
        <div className="settings-group">
          <h2 className="section-title">URL ও টাইটেল</h2>
          <div className="field">
            <label>পেজের টাইটেল</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label>লিংকের নাম (slug)</label>
            <input value={slug} onChange={(e) => setSlug(e.target.value)}
              placeholder="hijab" />
            <p className="settings-note">
              সাবডোমেইন হবে: <b>{subdomainHost(slug.trim().toLowerCase().replace(/[^a-z0-9\u0980-\u09FF]+/gi, '-').replace(/^-+|-+$/g, '') || 'shop')}</b>
            </p>
            <p className="settings-note">
              লিংকের নাম বদলালে পুরনো লিংক আর কাজ করবে না — অ্যাডে দেওয়া
              লিংক থাকলে সেটাও বদলে দিতে হবে।
            </p>
          </div>
        </div>
      </div>

      <div hidden={tab !== 'checkout'}>
        {settings && (
          <CheckoutFieldsCard fields={settings.checkoutFields}
            onChange={(checkoutFields) => setSettings({ ...settings, checkoutFields })} />
        )}
      </div>

      {/* ONE single Save button for the whole settings screen. */}
      <div className="editor-savebar">
        <span className="editor-savebar-note">
          {msg || errMsg || 'সব ট্যাবের বদল একসাথে সেভ হবে।'}
        </span>
        <button type="button" className="cta-btn add-btn editor-save-btn"
          onClick={save} disabled={saving}>
          {saving ? <BusyText>সেভ হচ্ছে…</BusyText> : 'সেভ করুন'}
        </button>
      </div>
    </>
  );
}
