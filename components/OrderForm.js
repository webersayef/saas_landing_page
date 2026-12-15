'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isValidBdPhone, normalizeBdPhone } from '@/lib/order-protection';
import { isFreeDelivery } from '@/lib/checkout';
import { cleanPageSettings } from '@/lib/page-settings';
import { pushFunnelEvents } from '@/lib/data-layer';
import { IconBag, IconPhone, IconChat, IconTruck, IconCheck, IconX } from './landingIcons';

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

export default function OrderForm({ slug, buttonText, capture, products, delivery, pageSettings }) {
  // Phase 29: checkout fields + selection mode from the page's
  // সেটিংস (defaults = the classic নাম/ফোন/ঠিকানা, multiple pick).
  const settings = cleanPageSettings(pageSettings);
  const checkoutFields = settings.checkoutFields.filter((f) => f.enabled);
  const singleMode = settings.selectionMode === 'single';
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
  const [sel, setSel] = useState(() => (list[0] ? { [list[0].id]: 1 } : {}));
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
      if (singleMode) return on ? { [p.id]: prev[p.id] || 1 } : {};
      const next = { ...prev };
      if (on) next[p.id] = next[p.id] || 1;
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

  async function submit(e) {
    e.preventDefault();
    if (!lines.length) {
      setState('অন্তত একটি প্রোডাক্ট বাছুন।');
      return;
    }
    pushFunnelEvents('begin_checkout', lines, total);
    setSending(true);
    setState('পাঠানো হচ্ছে…');
    setPopup(null);
    const items = lines.map((l) => ({
      productId: l.product.id,
      quantity: l.quantity,
      variants: Object.keys(l.variants).length ? l.variants : undefined,
    }));
    const res = await fetch('/api/public/order', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug, ...form, customFields: custom,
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
      router.push(window.location.pathname === '/' ? '/thank-you' : `/s/${slug}/thank-you`);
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
    return (
      <div key={p.id} className={'co-pcard' + (selected ? ' selected' : '')}>
        <div className="co-pcard-main">
          {multi && (
            <input type={singleMode ? 'radio' : 'checkbox'} className="co-check"
              name={singleMode ? 'co-product' : undefined} checked={selected}
              onChange={(e) => toggleLine(p, e.target.checked)}
              aria-label={`${p.name} বাছুন`} />
          )}
          {img && <img src={img} alt="" className="co-thumb" />}
          <span className="co-pinfo">
            <strong>{p.name}</strong>
            {p.subtitle ? <small>{p.subtitle}</small> : null}
          </span>
          <span className="co-price">
            <b>৳{unit}</b>
            {p.regularPrice > unit && <s>৳{p.regularPrice}</s>}
          </span>
        </div>
        {selected && variantGroups(p).map((g) => (
          <div key={g.name} className="co-vgroup">
            <span className="co-vname">{g.name}: <strong>{picked[g.name]}</strong></span>
            <div className="co-chips">
              {g.options.map((o) => (
                <button type="button" key={o.label}
                  className={'co-chip' + (picked[g.name] === o.label ? ' active' : '')}
                  onClick={() => pickVariant(p.id, g.name, o.label)}>
                  {o.label}
                  {o.price_delta ? ` — ৳${Math.max(0, (Number(p.price) || 0) + (Number(o.price_delta) || 0))}` : ''}
                </button>
              ))}
            </div>
          </div>
        ))}
        {selected && (
          <div className="co-stepper-row">
            <div className="co-stepper">
              <button type="button" aria-label="পরিমাণ কমান" disabled={qty <= 1}
                onClick={() => setLineQty(p.id, qty - 1)}>−</button>
              <span>{qty}</span>
              <button type="button" aria-label="পরিমাণ বাড়ান" disabled={qty >= MAX_QTY}
                onClick={() => setLineQty(p.id, qty + 1)}>+</button>
            </div>
            <span className="co-line-hint">৳{unit} × {qty} = <b>৳{unit * qty}</b></span>
          </div>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card">
      <div className="co-products">{list.map((p) => renderCard(p))}</div>

      {checkoutFields.map((f) => {
        if (f.id === 'name') return (
          <div key={f.id}>
            <label>{f.label}</label>
            <input value={form.customerName} onChange={set('customerName')}
              required={f.required} placeholder={f.placeholder || undefined} />
          </div>
        );
        if (f.id === 'phone') return (
          <div key={f.id}>
            <label>{f.label}</label>
            <input value={form.phone} onChange={set('phone')}
              required={f.required} placeholder={f.placeholder || undefined} />
            {phoneState === 'ok' && <p className="ok co-phone-ok" style={{ margin: '4px 0 0' }}><IconCheck size={16} /><span>সঠিক নম্বর</span></p>}
            {phoneState === 'bad' && (
              <p style={{ margin: '4px 0 0', color: '#b91c1c', fontWeight: 600 }}>
                <IconX size={16} /> <span>সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01 দিয়ে শুরু)</span>
              </p>
            )}
          </div>
        );
        if (f.id === 'address') return (
          <div key={f.id}>
            <label>{f.label}</label>
            <textarea value={form.address} onChange={set('address')}
              required={f.required} placeholder={f.placeholder || undefined}
              rows={2} style={{ width: '100%' }} />
          </div>
        );
        return (
          <div key={f.id}>
            <label>{f.label}</label>
            <input value={custom[f.id] || ''}
              onChange={(e) => setCustom({ ...custom, [f.id]: e.target.value })}
              required={f.required} placeholder={f.placeholder || undefined} />
          </div>
        );
      })}

      {areas.length > 0 && (
        <>
          <label>ডেলিভারি এলাকা</label>
          <div className="co-areas">
            {areas.map((a) => (
              <button type="button" key={a.id}
                className={'co-area' + (a.id === area?.id ? ' selected' : '')}
                onClick={() => setAreaId(a.id)}>
                <span>{a.label}</span>
                <b>{freeApplied ? 'ফ্রি' : `৳${a.charge}`}</b>
              </button>
            ))}
          </div>
          {freeApplied ? (
            <p className="ok co-free-ok" style={{ margin: '6px 0 0' }}><IconTruck size={18} /><span>আপনার অর্ডারে ফ্রি ডেলিভারি প্রযোজ্য হয়েছে!</span></p>
          ) : freeRule.enabled ? (
            <p className="muted" style={{ margin: '6px 0 0' }}>
              {freeRule.type === 'amount'
                ? `৳${freeRule.threshold} বা তার বেশি অর্ডারে ডেলিভারি ফ্রি!`
                : freeRule.type === 'product'
                  ? 'নির্দিষ্ট প্রোডাক্টে ডেলিভারি সম্পূর্ণ ফ্রি!'
                  : `${freeRule.threshold}টি বা তার বেশি প্রোডাক্ট কিনলেই ডেলিভারি ফ্রি!`}
            </p>
          ) : null}
        </>
      )}

      {lines.length > 0 && (
        <div className="co-summary">
          {lines.map((l) => (
            <div key={l.product.id} className="co-sum-line">
              <span>
                {l.product.name}
                {Object.keys(l.variants).length > 0 && (
                  <small>{Object.entries(l.variants).map(([g, v]) => `${g}: ${v}`).join(' · ')}</small>
                )}
              </span>
              <span>×{l.quantity}</span>
              <b>৳{l.unitPrice * l.quantity}</b>
            </div>
          ))}
          <div className="co-sum-row"><span>সাবটোটাল</span><span>৳{subtotal}</span></div>
          <div className="co-sum-row">
            <span>ডেলিভারি চার্জ{area ? ` (${area.label})` : ''}</span>
            <span>{deliveryCharge === 0 && area ? <b className="ok">ফ্রি</b> : `৳${deliveryCharge}`}</span>
          </div>
          {savings > 0 && (
            <div className="co-sum-row co-save"><span>মোট সাশ্রয়</span><span>− ৳{savings}</span></div>
          )}
          <div className="co-sum-row co-total"><span>সর্বমোট</span><span>৳{total}</span></div>
        </div>
      )}

      <p><button className="big-order-btn order-cta" type="submit" disabled={sending}>
        <IconBag size={22} />
        <span>{sending ? 'পাঠানো হচ্ছে…' : `${buttonText || 'অর্ডার কনফার্ম করুন'}${total > 0 ? ` · ৳${total}` : ''}`}</span>
      </button></p>
      <p className="muted" style={{ margin: 0 }}>পেমেন্ট: ক্যাশ অন ডেলিভারি — পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন।</p>
      {state && <p style={{ fontWeight: 600 }}>{state}</p>}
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
    </form>
  );
}
