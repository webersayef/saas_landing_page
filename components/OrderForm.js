'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isValidBdPhone, normalizeBdPhone } from '@/lib/order-protection';
import { isFreeDelivery } from '@/lib/checkout';
import { cleanPageSettings, productMetaFor, variationDisplay, colorValueForLabel } from '@/lib/page-settings';
import { pushFunnelEvents } from '@/lib/data-layer';
import { richTextToHtml, stripRichText } from '@/lib/rich-text';
import { IconBag, IconPhone, IconChat, IconTruck, IconCheck, IconX, IconShieldCheck, IconCash, IconClock } from './landingIcons';

// Phase 10 checkout — the Next.js landing system's CheckoutForm
// behaviour on the SaaS orderForm section (DESIGN-SPEC §4):
//   • every sellable product is a CARD (image, title, offer price
//     with the regular price struck); with more than one product
//     the page runs the demo's MULTI mode — tick any products,
//     each with its own −/+ quantity stepper (1–10); a
//     single-product page is the demo's single mode (that product,
//     one stepper).
//   • variation chips inside the selected card (Phase 9 groups);
//     the first option is the default pick, like the demo.
//   • delivery-area radio (ঢাকার ভিতরে / বাইরে) with the PAGE's
//     own charges + its free-delivery rule (lib/checkout.js).
//   • live summary: lines, সাবটোটাল, ডেলিভারি চার্জ, মোট সাশ্রয়
//     (only when > 0), সর্বমোট — and the total rides the submit
//     button, like the demo.
// The server recomputes EVERY taka (app/api/public/order) — this
// preview never decides the charged price. On success the form
// stores the server-built summary in sessionStorage and navigates
// to the thank-you route (the demo's model).
const MAX_QTY = 10; // the demo's stepper cap

function variantGroups(product) {
  return (product?.variants || []).filter(
    (g) => g && g.name && Array.isArray(g.options) && g.options.length,
  );
}

export default function OrderForm({ slug, buttonText, capture, products, delivery, pageSettings, preview = false, demoTemplateId = null }) {
  // Phase 29: checkout fields + selection mode from the page's
  // সেটিংস (defaults = the classic নাম/ফোন/ঠিকানা, multiple pick).
  const settings = cleanPageSettings(pageSettings);
  const checkoutFields = settings.checkoutFields.filter((f) => f.enabled);
  const singleMode = settings.selectionMode === 'single';
  const labels = settings.labels;
  const themeColor = settings.checkoutStyle.themeColor;
  const stickyMobile = settings.checkoutStyle.stickyMobile && !preview;
  const router = useRouter();
  const list = useMemo(
    () => (Array.isArray(products) ? products.filter(Boolean) : []),
    [products],
  );
  const multi = list.length > 1;
  const areas = delivery?.areas || [];
  const freeRule = delivery?.freeDelivery || { enabled: false };

  const [form, setForm] = useState({ customerName: '', phone: '', address: '' });
  const [custom, setCustom] = useState({}); // custom checkout field values by id
  // Selected lines: { [productId]: quantity }. The first product
  // starts ticked (the demo's initial selection in both modes).
  const [sel, setSel] = useState(() => (list[0] ? { [list[0].id]: productMetaFor(settings, list[0].id).defaultQty } : {}));
  // Variant picks: { [productId]: { [groupName]: optionLabel } } —
  // unset groups fall back to the first option (the demo default).
  const [choices, setChoices] = useState({});
  const [areaId, setAreaId] = useState(areas[0]?.id || 'inside');
  const [state, setState] = useState('');
  const [popup, setPopup] = useState(null);
  const [sending, setSending] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  function effectiveChoices(p) {
    const picked = choices[p.id] || {};
    const out = {};
    for (const g of variantGroups(p)) {
      const chosen = g.options.find((o) => o.label === picked[g.name]);
      out[g.name] = chosen ? chosen.label : g.options[0].label;
    }
    return out;
  }

  function unitPrice(p) {
    const picked = effectiveChoices(p);
    let unit = Number(p.price) || 0;
    for (const g of variantGroups(p)) {
      const opt = g.options.find((o) => o.label === picked[g.name]);
      if (opt) unit += Number(opt.price_delta) || 0;
    }
    return Math.max(0, unit);
  }

  const lines = useMemo(
    () =>
      list
        .filter((p) => sel[p.id])
        .map((p) => {
          const unit = unitPrice(p);
          const qty = Math.min(MAX_QTY, Math.max(1, Number(sel[p.id]) || 1));
          return { product: p, quantity: qty, unitPrice: unit, variants: effectiveChoices(p) };
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list, sel, choices],
  );
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const savings = lines.reduce((s, l) => {
    const d = (Number(l.product.regularPrice) || 0) - l.unitPrice;
    return d > 0 ? s + d * l.quantity : s;
  }, 0);
  const area = areas.find((a) => a.id === areaId) || areas[0] || null;
  const freeApplied = isFreeDelivery(freeRule, lines, subtotal);
  const deliveryCharge = !area ? 0 : freeApplied ? 0 : area.charge;
  const total = subtotal + deliveryCharge;

  // Live phone feedback (Phase 6A, from the demo's CheckoutForm):
  // as the customer types, show whether the number looks valid.
  const phoneState = !form.phone
    ? ''
    : isValidBdPhone(normalizeBdPhone(form.phone)) ? 'ok' : 'bad';

  /* ── Incomplete-order capture (Phase 6B, ported from the demo's
     CheckoutForm; fully inert when the tenant has the module off).
     While the visitor fills the form, the partial data is saved to
     /api/public/incomplete after the configured debounce delay, and
     once more via sendBeacon on pagehide — fire-and-forget, so the
     form NEVER waits on capture. Phase 10: the payload carries the
     whole cart (items[]), repriced server-side line by line. ── */
  const captureEnabled = !!(capture && capture.enabled);
  const captureDelaySeconds = Math.max(1, Number(capture?.delaySeconds) || 30);
  const sessionRef = useRef('');
  const completedRef = useRef(false);
  const lastSentRef = useRef('');
  const capturePayloadRef = useRef(null);

  // Mint / restore the capture session id once on mount.
  useEffect(() => {
    if (!captureEnabled) return;
    try {
      let sid = window.localStorage.getItem('ioc_session_id');
      if (!sid) {
        sid =
          'sess-' +
          Date.now().toString(36) +
          '-' +
          Math.random().toString(36).slice(2, 10);
        window.localStorage.setItem('ioc_session_id', sid);
      }
      sessionRef.current = sid;
      completedRef.current =
        window.localStorage.getItem('ioc_completed_session') === sid;
    } catch {
      // storage unavailable — capture silently stays off
    }
  }, [captureEnabled]);

  const linesSig = useMemo(
    () =>
      JSON.stringify(
        lines.map((l) => [l.product.id, l.variants, l.quantity, l.unitPrice]),
      ),
    [lines],
  );

  // Debounced lead save after the configured delay.
  useEffect(() => {
    if (!captureEnabled) return undefined;
    if (!sessionRef.current || completedRef.current) return undefined;
    const name = form.customerName.trim();
    const phone = normalizeBdPhone(form.phone);
    if (name.length < 2 || !isValidBdPhone(phone)) {
      capturePayloadRef.current = null;
      return undefined;
    }
    const items = lines.map((l) => ({
      productId: l.product.id,
      quantity: l.quantity,
      variants: Object.keys(l.variants).length ? l.variants : undefined,
    }));
    const payload = {
      slug,
      sessionId: sessionRef.current,
      name,
      phone,
      address: form.address.trim(),
      items,
      // Legacy single-line fields (first line) — older capture
      // consumers keep working; the endpoint prefers items[].
      productId: lines[0]?.product.id,
      variants: lines[0] && Object.keys(lines[0].variants).length ? lines[0].variants : undefined,
      quantity: lines[0]?.quantity || 1,
    };
    capturePayloadRef.current = payload;
    const timer = setTimeout(
      () => {
        const json = JSON.stringify(payload);
        if (json === lastSentRef.current) return;
        lastSentRef.current = json;
        fetch('/api/public/incomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: json,
        }).catch(() => {});
      },
      captureDelaySeconds * 1000
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captureEnabled, captureDelaySeconds, slug, form, linesSig]);

  // Last-chance save when the page is hidden / closed.
  useEffect(() => {
    if (!captureEnabled) return undefined;
    function onPageHide() {
      const payload = capturePayloadRef.current;
      if (!payload || completedRef.current) return;
      const json = JSON.stringify(payload);
      if (json === lastSentRef.current) return;
      try {
        if (
          navigator.sendBeacon(
            '/api/public/incomplete',
            new Blob([json], { type: 'application/json' })
          )
        ) {
          lastSentRef.current = json;
        }
      } catch {
        // beacon unsupported — the debounced save already ran
      }
    }
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [captureEnabled]);

  function toggleLine(p, on) {
    if (on && !sel[p.id]) {
      // GTM e-commerce data layer (only fires when enabled in the
      // GTM tab — the helper checks the published flags).
      pushFunnelEvents('add_to_cart', [{
        product: p, quantity: 1, unitPrice: unitPrice(p), variants: effectiveChoices(p),
      }]);
    }
    setSel((prev) => {
      // Single-selection pages: picking one product unpicks the rest.
      if (singleMode) return on ? { [p.id]: prev[p.id] || productMetaFor(settings, p.id).defaultQty } : {};
      const next = { ...prev };
      if (on) next[p.id] = next[p.id] || productMetaFor(settings, p.id).defaultQty;
      else delete next[p.id];
      return next;
    });
  }

  function setLineQty(id, qty) {
    setSel((prev) => ({
      ...prev,
      [id]: Math.min(MAX_QTY, Math.max(1, qty)),
    }));
  }

  function pickVariant(productId, groupName, label) {
    setChoices((prev) => ({
      ...prev,
      [productId]: { ...(prev[productId] || {}), [groupName]: label },
    }));
  }

  const mainBtnRef = useRef(null);
  const [mainBtnVisible, setMainBtnVisible] = useState(true);
  useEffect(() => {
    if (!stickyMobile || !mainBtnRef.current) return undefined;
    const ob = new IntersectionObserver(
      ([entry]) => setMainBtnVisible(entry.isIntersecting),
      { threshold: 0.2 },
    );
    ob.observe(mainBtnRef.current);
    return () => ob.disconnect();
  }, [stickyMobile]);

  async function submit(e) {
    e.preventDefault();
    if (!lines.length) {
      setState('অন্তত একটি প্রোডাক্ট বাছুন।');
      return;
    }
    if (sending) return;
    pushFunnelEvents('begin_checkout', lines, total);
    setSending(true);
    setState('পাঠানো হচ্ছে…');
    setPopup(null);
    const items = lines.map((l) => ({
      productId: l.product.id,
      quantity: l.quantity,
      variants: Object.keys(l.variants).length ? l.variants : undefined,
    }));
    // Phase 40: template preview checkout posts to the demo-order
    // endpoint (flagged demo, auto-deleted daily) — same form, same
    // thank-you experience, no tenant order is created.
    const res = await fetch(demoTemplateId ? '/api/public/demo-order' : '/api/public/order', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug, templateId: demoTemplateId || undefined, ...form, customFields: custom,
        items,
        areaId: area?.id,
        // Legacy single-line fields (first line) for older
        // consumers; the endpoint prefers items[].
        productId: lines[0]?.product.id,
        variants: items[0]?.variants,
        quantity: lines[0]?.quantity || 1,
        // Lets the server convert this session's captured lead
        // (Phase 6B two-layer conversion, layer 1).
        sessionId: sessionRef.current || undefined,
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      // A completed order closes this capture session for good.
      if (sessionRef.current) {
        completedRef.current = true;
        try {
          window.localStorage.setItem('ioc_completed_session', sessionRef.current);
        } catch { /* storage unavailable — server-side phone match still converts */ }
      }
      // Thank-you (the demo's sessionStorage model): stash the
      // SERVER-built summary, then go to the thank-you route. On a
      // shop host (subdomain / custom domain) the shop lives at
      // '/', so the thank-you is '/thank-you' (middleware rewrites
      // it to this page's thank-you route); on the root domain it
      // is '/s/<slug>/thank-you'. sessionStorage is per-origin, so
      // staying on the same host keeps the summary readable.
      try {
        window.sessionStorage.setItem('saas_last_order', JSON.stringify(d.summary || {}));
      } catch { /* storage unavailable — thank-you shows its fallback */ }
      router.push(demoTemplateId
        ? `/preview/${demoTemplateId}/thank-you`
        : window.location.pathname === '/' ? '/thank-you' : `/s/${slug}/thank-you`);
      return;
    }
    setSending(false);
    if (d.errorCode === 'COOLDOWN' || d.errorCode === 'BLOCKED_IP') {
      // Order Protection rejection → popup with Call/WhatsApp buttons
      // (demo payload shape: errorCode + message + supportPhone).
      setState('');
      setPopup({ message: d.error || 'অর্ডার করা যায়নি।', supportPhone: d.supportPhone || '' });
    } else {
      setState(d.error || 'অর্ডার করা যায়নি, আবার চেষ্টা করুন।');
    }
  }

  const waNumber = popup?.supportPhone
    ? normalizeBdPhone(popup.supportPhone).replace(/^0/, '880')
    : '';

  function renderCard(p) {
    const selected = Boolean(sel[p.id]);
    const qty = Math.min(MAX_QTY, Math.max(1, Number(sel[p.id]) || 1));
    const unit = unitPrice(p);
    const picked = effectiveChoices(p);
    const img = p.images?.[0] || p.imageUrl || p.image;
    const meta = productMetaFor(settings, p.id);
    return (
      <div key={p.id} role="button" tabIndex={0} aria-pressed={selected}
        className={'co2-pcard' + (selected ? ' selected' : '')}
        onClick={() => { if (multi) toggleLine(p, !selected); }}
        onKeyDown={(e) => {
          if (multi && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault(); toggleLine(p, !selected);
          }
        }}>
        {meta.badge && (
          <span className="co2-badge" style={{ background: meta.badgeColor }}>{meta.badge}</span>
        )}
        <div className="co2-pcard-main">
          <span className={'co2-radio' + (selected ? ' on' : '')} aria-hidden="true" />
          {img
            ? <img src={img} alt="" className="co2-thumb" loading="lazy" />
            : <span className="co2-thumb co2-thumb-empty"><IconBag size={26} /></span>}
          <span className="co2-pinfo">
            <strong>{p.name}</strong>
            {stripRichText(p.subtitle) ? <small dangerouslySetInnerHTML={{ __html: richTextToHtml(p.subtitle) }} /> : null}
          </span>
          <span className="co2-price">
            <b>৳{unit}</b>
            {p.regularPrice > unit && <s>৳{p.regularPrice}</s>}
          </span>
        </div>
        {selected && variantGroups(p).map((g) => {
          const display = variationDisplay(g, meta.variationStyle);
          return (
            <div key={g.name} className="co2-vgroup" onClick={(e) => e.stopPropagation()}>
              <span className="co2-vname">{g.name}: <strong>{picked[g.name]}</strong></span>
              <div className="co2-chips">
                {g.options.map((o) => display === 'swatch' ? (
                  <button type="button" key={o.label} title={o.label}
                    aria-label={`${g.name}: ${o.label}`}
                    className={'co2-swatch' + (picked[g.name] === o.label ? ' active' : '')}
                    style={{ background: colorValueForLabel(o.label) || '#e5e7eb' }}
                    onClick={() => pickVariant(p.id, g.name, o.label)} />
                ) : (
                  <button type="button" key={o.label}
                    className={'co2-chip' + (picked[g.name] === o.label ? ' active' : '')}
                    onClick={() => pickVariant(p.id, g.name, o.label)}>
                    {o.label}
                    {o.price_delta ? ` — ৳${Math.max(0, (Number(p.price) || 0) + (Number(o.price_delta) || 0))}` : ''}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {selected && (
          <div className="co2-stepper-row" onClick={(e) => e.stopPropagation()}>
            <div className="co2-stepper">
              <button type="button" aria-label="পরিমাণ কমান" disabled={qty <= 1}
                onClick={() => setLineQty(p.id, qty - 1)}>−</button>
              <span key={qty} className="co2-qty-num">{qty}</span>
              <button type="button" aria-label="পরিমাণ বাড়ান" disabled={qty >= MAX_QTY}
                onClick={() => setLineQty(p.id, qty + 1)}>+</button>
            </div>
            <span className="co2-line-hint">৳{unit} × {qty} = <b>৳{unit * qty}</b></span>
          </div>
        )}
      </div>
    );
  }

  const freeProgress = (() => {
    if (!freeRule.enabled || freeApplied) return null;
    if (freeRule.type === 'amount' && freeRule.threshold > 0) {
      const left = Math.max(0, freeRule.threshold - subtotal);
      return { pct: Math.min(100, (subtotal / freeRule.threshold) * 100),
        text: `আর মাত্র ৳${left} কিনলেই ফ্রি ডেলিভারি!` };
    }
    if (freeRule.type === 'qty' && freeRule.threshold > 0) {
      const q = lines.reduce((n, l) => n + l.quantity, 0);
      return { pct: Math.min(100, (q / freeRule.threshold) * 100),
        text: `আর ${Math.max(0, freeRule.threshold - q)}টি প্রোডাক্ট কিনলেই ফ্রি ডেলিভারি!` };
    }
    return null;
  })();

  const orderLabel = labels.orderButton || buttonText || 'অর্ডার কনফার্ম করুন';

  return (
    <form onSubmit={submit} className="co2-card"
      style={{ '--co-theme': themeColor }}>
      {/* Phase 37: header band inside the checkout box — dark
          theme strip, white bold title, small COD line (owner
          screenshot). Settings/editor can switch it off or edit
          both texts; colour follows the checkout theme. */}
      {settings.checkoutHeader.enabled && (
        <div className="co2-head">
          <h3 className="co2-head-title">{settings.checkoutHeader.title}</h3>
          {settings.checkoutHeader.subtitle && (
            <p className="co2-head-sub">{settings.checkoutHeader.subtitle}</p>
          )}
        </div>
      )}
      <h3 className="co2-title">{labels.productsTitle}</h3>
      <div className="co2-products">{list.map((p) => renderCard(p))}</div>

      <div className="co2-cols">
        <div className="co2-left">
          <h3 className="co2-title">{labels.infoTitle}</h3>
          {checkoutFields.map((f) => {
            const common = {
              required: f.required,
              placeholder: f.placeholder || undefined,
            };
            if (f.id === 'name') return (
              <div key={f.id} className="co2-field">
                <label>{f.label}</label>
                <input value={form.customerName} onChange={set('customerName')}
                  autoComplete="name" {...common} />
              </div>
            );
            if (f.id === 'phone') return (
              <div key={f.id} className="co2-field">
                <label>{f.label}</label>
                <input value={form.phone} onChange={set('phone')}
                  autoComplete="tel" inputMode="tel" {...common} />
                {phoneState === 'ok' && <p className="ok co2-phone-ok"><IconCheck size={16} /><span>সঠিক নম্বর</span></p>}
                {phoneState === 'bad' && (
                  <p className="co2-phone-bad">
                    <IconX size={16} /> <span>সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01 দিয়ে শুরু)</span>
                  </p>
                )}
              </div>
            );
            if (f.id === 'address') return (
              <div key={f.id} className="co2-field">
                <label>{f.label}</label>
                <textarea value={form.address} onChange={set('address')}
                  autoComplete="street-address" rows={2} {...common} />
              </div>
            );
            return (
              <div key={f.id} className="co2-field">
                <label>{f.label}</label>
                <input value={custom[f.id] || ''}
                  onChange={(e) => setCustom({ ...custom, [f.id]: e.target.value })}
                  {...common} />
              </div>
            );
          })}

          {areas.length > 0 && (
            <>
              <h3 className="co2-title co2-title-gap">{labels.deliveryTitle}</h3>
              <div className="co2-areas">
                {areas.map((a) => (
                  <button type="button" key={a.id}
                    className={'co2-area' + (a.id === area?.id ? ' selected' : '')}
                    onClick={() => setAreaId(a.id)}>
                    <span className={'co2-radio' + (a.id === area?.id ? ' on' : '')} aria-hidden="true" />
                    <span className="co2-area-label">{a.label}</span>
                    <b>{freeApplied ? 'ফ্রি' : `৳${a.charge}`}</b>
                  </button>
                ))}
              </div>
              {freeApplied ? (
                <p className="ok co2-free-ok"><IconTruck size={18} /><span>আপনার অর্ডারে ফ্রি ডেলিভারি প্রযোজ্য হয়েছে!</span></p>
              ) : freeProgress ? (
                <div className="co2-free-progress">
                  <p>{freeProgress.text}</p>
                  <div className="co2-progress"><span style={{ width: `${freeProgress.pct}%` }} /></div>
                </div>
              ) : freeRule.enabled && freeRule.type === 'product' ? (
                <p className="muted co2-free-note">নির্দিষ্ট প্রোডাক্টে ডেলিভারি সম্পূর্ণ ফ্রি!</p>
              ) : null}
            </>
          )}
        </div>

        <div className="co2-right">
          <h3 className="co2-title">{labels.summaryTitle}</h3>
          {lines.length > 0 ? (
            <div className="co2-summary">
              {lines.map((l) => {
                const img = l.product.images?.[0] || l.product.imageUrl || l.product.image;
                return (
                  <div key={l.product.id} className="co2-sum-line">
                    {img && <img src={img} alt="" className="co2-sum-thumb" loading="lazy" />}
                    <span className="co2-sum-name">
                      {l.product.name}
                      {Object.keys(l.variants).length > 0 && (
                        <small>{Object.entries(l.variants).map(([g, v]) => `${g}: ${v}`).join(' · ')}</small>
                      )}
                    </span>
                    <span>×{l.quantity}</span>
                    <b>৳{l.unitPrice * l.quantity}</b>
                  </div>
                );
              })}
              <div className="co2-sum-row"><span>{labels.subtotal}</span><span>৳{subtotal}</span></div>
              <div className="co2-sum-row">
                <span>{labels.delivery}{area ? ` (${area.label})` : ''}</span>
                <span>{deliveryCharge === 0 && area ? <b className="ok">ফ্রি</b> : `৳${deliveryCharge}`}</span>
              </div>
              {savings > 0 && (
                <div className="co2-sum-row co2-save"><span>{labels.savings}</span><span>− ৳{savings}</span></div>
              )}
              <div className="co2-sum-row co2-total"><span>{labels.total}</span><span>৳{total}</span></div>
            </div>
          ) : (
            <p className="muted">অন্তত একটি প্রোডাক্ট বাছুন।</p>
          )}

          <div className="co2-cod">
            <IconCash size={26} />
            <span><b>{labels.codTitle}</b><small>{labels.codText}</small></span>
          </div>

          <button ref={mainBtnRef} className="co2-order-btn" type="submit" disabled={sending}>
            <span className="co2-btn-shine" aria-hidden="true" />
            <IconBag size={22} />
            <span>{sending ? 'পাঠানো হচ্ছে…' : `${orderLabel}${total > 0 ? ` · ৳${total}` : ''}`}</span>
          </button>
          <div className="co2-trust">
            <span><IconShieldCheck size={17} /> নিরাপদ অর্ডার</span>
            <span><IconTruck size={17} /> দ্রুত ডেলিভারি</span>
            <span><IconClock size={17} /> সহজ রিটার্ন</span>
          </div>
          <p className="co2-privacy">{labels.privacy}</p>
          {state && <p className="co2-state">{state}</p>}
          {popup && (
            <div className="protection-popup" role="alert">
              <p style={{ margin: '0 0 10px', fontWeight: 600 }}>{popup.message}</p>
              {popup.supportPhone && (
                <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: 0 }}>
                  <a className="btn" href={`tel:${popup.supportPhone}`}><IconPhone size={18} /><span>কল করুন: {popup.supportPhone}</span></a>
                  <a className="btn" href={`https://wa.me/${waNumber}`} target="_blank" rel="noreferrer"><IconChat size={18} /><span>WhatsApp</span></a>
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {stickyMobile && !mainBtnVisible && (
        <div className="co2-sticky">
          <span className="co2-sticky-total"><small>{labels.total}</small><b>৳{total}</b></span>
          <button className="co2-order-btn co2-sticky-btn" type="submit" disabled={sending}>
            <span className="co2-btn-shine" aria-hidden="true" />
            <IconBag size={20} />
            <span>{sending ? 'পাঠানো হচ্ছে…' : orderLabel}</span>
          </button>
        </div>
      )}
    </form>
  );
}
