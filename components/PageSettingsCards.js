'use client';
// Phase 29 — cards for the per-page সেটিংস screen (opened from the
// page list). These used to live inside the design editor; the
// editor is design-only now (Elementor model), so product attach +
// delivery settings moved here. One Save button on the settings
// screen persists everything.
import { parseVariants } from '@/lib/products';

// Attach products to this page (the demo's page_products model).
// When the attach list is non-empty the public page sells ONLY the
// attached products; empty falls back to the legacy single product.
// Phase 29 additions: per-product variation on/off and whether the
// customer may pick a single product or multiple.
export function AttachCard({
  products, attached, onChange,
  selectionMode, onSelectionMode, variationOffIds, onVariationOff,
  productMeta = {}, onProductMeta, showSelection = true,
}) {
  const metaFor = (id) => productMeta[id] || {
    badge: '', badgeColor: '#e11d48', defaultQty: 1, variationStyle: 'auto',
  };
  const setMeta = (id, patch) => onProductMeta
    && onProductMeta({ ...productMeta, [id]: { ...metaFor(id), ...patch } });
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
  function toggleVariation(id, show) {
    const off = new Set(variationOffIds || []);
    if (show) off.delete(id); else off.add(id);
    onVariationOff([...off]);
  }

  return (
    <div className="settings-group">
      <h2 className="section-title">পেজে সংযুক্ত প্রোডাক্ট</h2>
      <p className="settings-note">
        এখানে প্রোডাক্ট সংযুক্ত করলে পাবলিক পেজে শুধু এই প্রোডাক্টগুলোই দেখা যাবে এবং
        কাস্টমার অর্ডার ফর্মে এগুলোর মধ্য থেকে বেছে নিতে পারবে। তালিকা খালি রাখলে
        পেজের একক প্রোডাক্টটিই (থাকলে) বিক্রি হবে।
      </p>
      {attachedProducts.length === 0 && (
        <p className="muted">এখনো কোনো প্রোডাক্ট সংযুক্ত নেই — পেজটি একক প্রোডাক্ট মোডে আছে।</p>
      )}
      {attachedProducts.map((p, i) => {
        const hasVariants = parseVariants(p).length > 0;
        const variationOn = !(variationOffIds || []).includes(p.id);
        return (
          <div key={p.id} className="picker-row">
            {(p.images?.[0] || p.imageUrl)
              ? <img src={p.images?.[0] || p.imageUrl} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 8 }} />
              : null}
            <span className="picker-main">
              <b>{p.name}</b> <span className="muted">— ৳{p.price}</span>
              {p.status === 'hidden' && <span className="active-badge off">লুকানো — পেজে দেখা যাবে না</span>}
              {hasVariants ? (
                <label className="check-row" style={{ marginTop: 4 }}>
                  <input type="checkbox" checked={variationOn}
                    onChange={(e) => toggleVariation(p.id, e.target.checked)} />
                  ভ্যারিয়েশন দেখান (সাইজ/রঙ ইত্যাদি)
                </label>
              ) : (
                <span className="muted" style={{ display: 'block', marginTop: 4 }}>এই প্রোডাক্টে ভ্যারিয়েশন নেই</span>
              )}
            </span>
            {onProductMeta && (
              <span className="co-meta-grid">
                <label>ব্যাজ
                  <input value={metaFor(p.id).badge} placeholder="যেমন: সেরা অফার"
                    onChange={(e) => setMeta(p.id, { badge: e.target.value })} />
                </label>
                <label>ব্যাজের রঙ
                  <input type="color" value={metaFor(p.id).badgeColor}
                    onChange={(e) => setMeta(p.id, { badgeColor: e.target.value })} />
                </label>
                <label>ডিফল্ট পরিমাণ
                  <input type="number" min="1" max="10" value={metaFor(p.id).defaultQty}
                    onChange={(e) => setMeta(p.id, { defaultQty: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
                </label>
                <label>ভ্যারিয়েশন স্টাইল
                  <select value={metaFor(p.id).variationStyle}
                    onChange={(e) => setMeta(p.id, { variationStyle: e.target.value })}>
                    <option value="auto">অটো</option>
                    <option value="swatch">কালার সোয়াচ</option>
                    <option value="pill">বাটন পিল</option>
                  </select>
                </label>
              </span>
            )}
            <span className="picker-sort">
              <button type="button" className="edit-btn" title="উপরে নিন" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="edit-btn" title="নিচে নিন" disabled={i === attachedProducts.length - 1} onClick={() => move(i, 1)}>↓</button>
            </span>
            <button type="button" className="danger-btn" onClick={() => onChange(attached.filter((x) => x !== p.id))}>সরান</button>
          </div>
        );
      })}
      {unattached.length > 0 && (
        <div className="field">
          <label>প্রোডাক্ট সংযুক্ত করুন</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {/* Selecting attaches IMMEDIATELY — owner flow: pick from
                dropdown then Save. Requiring a second button click
                silently saved an empty attach list (product never
                showed on the landing page). */}
            <select id="attach-product-select" value="" style={{ flex: 1, minWidth: 200 }}
              onChange={(e) => {
                if (e.target.value && !attached.includes(e.target.value)) {
                  onChange([...attached, e.target.value]);
                }
              }}>
              <option value="">— প্রোডাক্ট বাছুন —</option>
              {unattached.map((p) => <option key={p.id} value={p.id}>{p.name} — ৳{p.price}</option>)}
            </select>
          </div>
        </div>
      )}
      {products.length === 0 && (
        <p className="muted">আগে <a href="/dashboard/products">প্রোডাক্ট পেজ</a> থেকে প্রোডাক্ট যোগ করুন।</p>
      )}
      {showSelection && (
      <div className="field" style={{ marginTop: 14 }}>
        <label>কাস্টমার কয়টি প্রোডাক্ট বাছতে পারবে?</label>
        <label className="check-row">
          <input type="radio" name="selection-mode" checked={selectionMode !== 'single'}
            onChange={() => onSelectionMode('multiple')} />
          একাধিক প্রোডাক্ট একসাথে বাছতে পারবে
        </label>
        <label className="check-row">
          <input type="radio" name="selection-mode" checked={selectionMode === 'single'}
            onChange={() => onSelectionMode('single')} />
          শুধু একটি প্রোডাক্ট বাছতে পারবে
        </label>
      </div>
      )}
    </div>
  );
}

// Per-page checkout delivery settings — area charges + the
// free-delivery rule. Works on the storable shape
// { inside, outside, freeDelivery }; the settings screen's single
// Save button persists it (PATCH /api/me/pages validates it
// server-side via lib/checkout.js).
export function DeliveryCard({ products, delivery, onChange }) {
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
      <h2 className="section-title">ডেলিভারি চার্জ</h2>
      <p className="settings-note">
        এই পেজের চেকআউটে ডেলিভারি চার্জ এখান থেকেই যাবে।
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
