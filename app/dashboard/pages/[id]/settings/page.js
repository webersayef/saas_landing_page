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
import {
  getPageSettings, BUILTIN_FIELD_IDS, CHECKOUT_THEME_PRESETS,
  CHECKOUT_LABEL_PRESETS,
} from '@/lib/page-settings';
import { subdomainHost, subdomainUrl, isAsciiSlug } from '@/lib/page-links';
import { AttachCard, DeliveryCard } from '@/components/PageSettingsCards';
import DomainCard from '@/components/DomainCard';
import CopyLink from '@/components/CopyLink';
import SlugCheck from '@/components/SlugCheck';
import { SkeletonPage, BusyText } from '@/components/Skeleton';

async function api(path, opts) {
  const res = await fetch(path, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json().catch(() => ({ error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' }));
}

// Phase 32: চেকআউট is its own tab; inside it the plugin's 6
// sub-tabs step by step (সাধারণ/প্রোডাক্ট/ফর্ম ফিল্ড/স্টাইল/
// থ্যাংক ইউ/লেবেল). Domain + URL stay top-level. Old ?tab=
// values (products/delivery/checkout-form) map into sub-tabs.
const TABS = [
  { id: 'checkout', label: 'চেকআউট' },
  { id: 'domain', label: 'ডোমেইন কানেক্ট' },
  { id: 'url', label: 'URL' },
];
const CHECKOUT_SUBTABS = [
  { id: 'general', label: 'সাধারণ' },
  { id: 'products', label: 'প্রোডাক্ট' },
  { id: 'fields', label: 'ফর্ম ফিল্ড' },
  { id: 'style', label: 'স্টাইল' },
  { id: 'thankyou', label: 'থ্যাংক ইউ' },
  { id: 'labels', label: 'লেবেল' },
];
const LABEL_FIELDS = [
  ['productsTitle', 'পণ্য সেকশনের শিরোনাম'],
  ['infoTitle', 'তথ্য সেকশনের শিরোনাম'],
  ['deliveryTitle', 'ডেলিভারি শিরোনাম'],
  ['summaryTitle', 'সারাংশের শিরোনাম'],
  ['subtotal', 'সাবটোটাল'],
  ['delivery', 'ডেলিভারি চার্জ'],
  ['savings', 'মোট সাশ্রয়'],
  ['total', 'সর্বমোট'],
  ['codTitle', 'COD শিরোনাম'],
  ['codText', 'COD লেখা'],
  ['orderButton', 'অর্ডার বাটনের লেখা (খালি = পেজের বাটন)'],
  ['privacy', 'গোপনীয়তার লেখা'],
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
  const [tab, setTab] = useState('checkout');
  const [subTab, setSubTab] = useState('general');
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
    const legacy = { products: 'products', delivery: 'general', 'checkout-form': 'fields' };
    if (legacy[wanted]) { setTab('checkout'); setSubTab(legacy[wanted]); }
    if (CHECKOUT_SUBTABS.some((t) => t.id === wanted)) {
      setTab('checkout'); setSubTab(wanted);
    }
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
      <div hidden={tab !== 'checkout'}>
        <div className="co-subtabs" role="tablist" aria-label="চেকআউটের বিভাগ">
          {CHECKOUT_SUBTABS.map((t, i) => (
            <button key={t.id} type="button" role="tab" aria-selected={subTab === t.id}
              className={`co-subtab${subTab === t.id ? ' active' : ''}`}
              onClick={() => setSubTab(t.id)}>
              <span className="co-subtab-num">{i + 1}</span>{t.label}
            </button>
          ))}
        </div>

        <div hidden={subTab !== 'general'}>
          {delivery && (
            <DeliveryCard products={products} delivery={delivery} onChange={setDelivery} />
          )}
          {settings && (
            <div className="settings-group">
              <h2 className="section-title">প্রোডাক্ট বাছাই</h2>
              <label className="check-row">
                <input type="radio" name="selection-mode" checked={settings.selectionMode !== 'single'}
                  onChange={() => setSettings({ ...settings, selectionMode: 'multiple' })} />
                একাধিক প্রোডাক্ট একসাথে বাছতে পারবে
              </label>
              <label className="check-row">
                <input type="radio" name="selection-mode" checked={settings.selectionMode === 'single'}
                  onChange={() => setSettings({ ...settings, selectionMode: 'single' })} />
                শুধু একটি প্রোডাক্ট বাছতে পারবে
              </label>
            </div>
          )}
        </div>

        <div hidden={subTab !== 'products'}>
          {settings && (
            <AttachCard products={products} attached={attached} onChange={setAttached}
              showSelection={false}
              productMeta={settings.productMeta}
              onProductMeta={(productMeta) => setSettings({ ...settings, productMeta })}
              variationOffIds={settings.variationOffIds}
              onVariationOff={(ids) => setSettings({ ...settings, variationOffIds: ids })} />
          )}
        </div>

        <div hidden={subTab !== 'fields'}>
          {settings && (
            <CheckoutFieldsCard fields={settings.checkoutFields}
              onChange={(checkoutFields) => setSettings({ ...settings, checkoutFields })} />
          )}
        </div>

        <div hidden={subTab !== 'style'}>
          {settings && (
            <div className="settings-group">
              <h2 className="section-title">চেকআউটের থিম কালার</h2>
              <p className="settings-note">এক ক্লিকেই পুরো চেকআউটের রঙ বদলে যাবে — বাটন, সিলেক্ট করা কার্ড, দাম সব একসাথে।</p>
              <div className="co-theme-row">
                {CHECKOUT_THEME_PRESETS.map((preset) => (
                  <button key={preset.id} type="button" title={preset.name}
                    aria-label={`থিম কালার ${preset.name}`}
                    className={`co-theme-swatch${settings.checkoutStyle.themeColor === preset.color ? ' active' : ''}`}
                    style={{ background: preset.color }}
                    onClick={() => setSettings({
                      ...settings,
                      checkoutStyle: { ...settings.checkoutStyle, themeColor: preset.color },
                    })} />
                ))}
                <label className="co-theme-custom">
                  নিজের রঙ
                  <input type="color" value={settings.checkoutStyle.themeColor}
                    onChange={(e) => setSettings({
                      ...settings,
                      checkoutStyle: { ...settings.checkoutStyle, themeColor: e.target.value },
                    })} />
                </label>
              </div>
              <div className="co-style-preview" style={{ '--co-theme': settings.checkoutStyle.themeColor }}>
                <span className="co-style-preview-card selected">
                  <span className="co2-radio on" /> প্রোডাক্ট কার্ড <b>৳৯৯০</b>
                </span>
                <span className="co-style-preview-btn">
                  <span className="co2-btn-shine" aria-hidden="true" />
                  {settings.labels.orderButton || 'অর্ডার কনফার্ম করুন'} · ৳১,০৫০
                </span>
              </div>
              <label className="check-row" style={{ marginTop: 14 }}>
                <input type="checkbox" checked={settings.checkoutStyle.stickyMobile}
                  onChange={(e) => setSettings({
                    ...settings,
                    checkoutStyle: { ...settings.checkoutStyle, stickyMobile: e.target.checked },
                  })} />
                মোবাইলে নিচে sticky অর্ডার বাটন দেখান
              </label>

              {/* Phase 37: checkout header band inside the box. */}
              <h2 className="section-title" style={{ marginTop: 26 }}>চেকআউটের হেডার ব্যান্ড</h2>
              <label className="check-row">
                <input type="checkbox" checked={settings.checkoutHeader.enabled}
                  onChange={(e) => setSettings({
                    ...settings,
                    checkoutHeader: { ...settings.checkoutHeader, enabled: e.target.checked },
                  })} />
                চেকআউট বক্সের উপরে হেডার ব্যান্ড দেখান
              </label>
              {settings.checkoutHeader.enabled && (
                <>
                  <div className="co-head-preview"
                    style={{ '--co-theme': settings.checkoutStyle.themeColor }}>
                    <div className="co2-head">
                      <h3 className="co2-head-title">{settings.checkoutHeader.title}</h3>
                      {settings.checkoutHeader.subtitle && (
                        <p className="co2-head-sub">{settings.checkoutHeader.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <div className="field">
                    <label>হেডারের শিরোনাম</label>
                    <input value={settings.checkoutHeader.title}
                      onChange={(e) => setSettings({
                        ...settings,
                        checkoutHeader: { ...settings.checkoutHeader, title: e.target.value },
                      })} />
                  </div>
                  <div className="field">
                    <label>হেডারের ছোট লাইন</label>
                    <input value={settings.checkoutHeader.subtitle}
                      onChange={(e) => setSettings({
                        ...settings,
                        checkoutHeader: { ...settings.checkoutHeader, subtitle: e.target.value },
                      })} />
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div hidden={subTab !== 'thankyou'}>
          {settings && (
            <div className="settings-group">
              <h2 className="section-title">থ্যাংক ইউ পেজ</h2>
              <div className="field">
                <label>শিরোনাম</label>
                <input value={settings.thankYou.title}
                  onChange={(e) => setSettings({
                    ...settings,
                    thankYou: { ...settings.thankYou, title: e.target.value },
                  })} />
              </div>
              <div className="field">
                <label>বার্তা</label>
                <textarea rows={3} value={settings.thankYou.message}
                  onChange={(e) => setSettings({
                    ...settings,
                    thankYou: { ...settings.thankYou, message: e.target.value },
                  })} />
              </div>
              <label className="check-row" style={{ marginTop: 14 }}>
                <input type="checkbox" checked={settings.thankYou.contactLineEnabled}
                  onChange={(e) => setSettings({
                    ...settings,
                    thankYou: {
                      ...settings.thankYou,
                      contactLineEnabled: e.target.checked,
                    },
                  })} />
                যোগাযোগের লাইন দেখান
              </label>
              <div className="field">
                <label>যোগাযোগের লাইন</label>
                <input value={settings.thankYou.contactLine}
                  disabled={!settings.thankYou.contactLineEnabled}
                  onChange={(e) => setSettings({
                    ...settings,
                    thankYou: { ...settings.thankYou, contactLine: e.target.value },
                  })} />
              </div>
              <div className="field">
                <label>কাস্টম HTML কোড (ঐচ্ছিক)</label>
                <textarea rows={7} spellCheck={false}
                  className="ty-custom-html"
                  placeholder="<div>আপনার কাস্টম লেখা বা HTML</div>"
                  value={settings.thankYou.customHtml}
                  onChange={(e) => setSettings({
                    ...settings,
                    thankYou: { ...settings.thankYou, customHtml: e.target.value },
                  })} />
                <small className="muted">
                  কোডটি নিরাপদ স্যান্ডবক্সে চলবে; মূল পেজের তথ্যে প্রবেশ করতে পারবে না।
                </small>
              </div>
            </div>
          )}
        </div>

        <div hidden={subTab !== 'labels'}>
          {settings && (
            <div className="settings-group">
              <h2 className="section-title">চেকআউটের লেবেল</h2>
              <div className="co-label-presets">
                <button type="button" className="edit-btn"
                  onClick={() => setSettings({ ...settings, labels: { ...CHECKOUT_LABEL_PRESETS.bn } })}>
                  বাংলা প্রিসেট
                </button>
                <button type="button" className="edit-btn"
                  onClick={() => setSettings({ ...settings, labels: { ...CHECKOUT_LABEL_PRESETS.en } })}>
                  English preset
                </button>
              </div>
              <div className="form-grid">
                {LABEL_FIELDS.map(([key, label]) => (
                  <div key={key} className="field">
                    <label>{label}</label>
                    <input value={settings.labels[key]}
                      onChange={(e) => setSettings({
                        ...settings,
                        labels: { ...settings.labels, [key]: e.target.value },
                      })} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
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
            <SlugCheck slug={slug} excludePageId={page.id}
              onPick={(s) => setSlug(s)} />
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
