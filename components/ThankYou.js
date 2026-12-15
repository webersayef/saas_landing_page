'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { thankYouSummaryFor } from '@/lib/checkout';
import { dataLayerFlags, purchaseDataLayerEvent } from '@/lib/data-layer';

// Thank-you view (Phase 10, the demo's /thank-you model): the
// order form stashed the SERVER-built summary in sessionStorage
// ('saas_last_order') right before navigating here. The summary
// renders ONLY when its slug matches this page — another shop's
// leftover is never shown, and nothing is fetched by order id, so
// no customer's order can be enumerated from this route.
export default function ThankYou({
  slug, shopName, pixelId, purchaseMode = 'instant', gtmId = '', thankYou = null,
  gtmDataLayer = false, gtmOrderDataLayer = false, tiktokPixelId = '',
}) {
  const [order, setOrder] = useState(undefined); // undefined = loading
  const [backHref, setBackHref] = useState(`/s/${slug}`);

  useEffect(() => {
    // On a shop host the shop lives at '/'; on the root domain at
    // '/s/<slug>'. "আরো কিনুন" must stay on the same host.
    if (window.location.pathname === '/thank-you') setBackHref('/');
    let raw = null;
    try {
      raw = window.sessionStorage.getItem('saas_last_order');
    } catch { /* storage unavailable — fallback view */ }
    const summary = thankYouSummaryFor(raw, slug);
    setOrder(summary);
    // Phase 22 purchase mode: 'instant' fires browser Purchase here
    // (eventID = order id, deduplicated against the server CAPI
    // twin); 'confirmed' fires NOTHING here — the server sends
    // Purchase only when the seller confirms the order (owner's
    // WordPress logic). GTM dataLayer + TikTok follow the same rule.
    if (summary && purchaseMode !== 'confirmed') {
      if (pixelId && typeof window.fbq === 'function') {
        try {
          window.fbq('track', 'Purchase', {
            value: summary.total, currency: 'BDT',
          }, { eventID: summary.orderId });
        } catch { /* pixel blocked — the order already stands */ }
      }
      if (tiktokPixelId && window.ttq && typeof window.ttq.track === 'function') {
        try {
          window.ttq.track('CompletePayment', {
            value: summary.total, currency: 'BDT',
            content_type: 'product', quantity: summary.items?.length || 1,
          }, { event_id: summary.orderId });
        } catch { /* blocked — order stands */ }
      }
      // Phase 23: GTM purchase data only when the seller enabled
      // both the data layer and the order data layer in the GTM tab.
      const dl = dataLayerFlags({
        gtmEnabled: Boolean(gtmId), gtmDataLayer, gtmOrderDataLayer,
      });
      if (gtmId && dl.order) {
        try {
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ ecommerce: null });
          window.dataLayer.push(purchaseDataLayerEvent(summary));
        } catch { /* blocked — order stands */ }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (order === undefined) return <main />;

  if (!order) {
    return (
      <main>
        <div className="thanks-wrap">
          <div className="thanks-icon">🛍️</div>
          <h1>কোনো সাম্প্রতিক অর্ডার পাওয়া যায়নি</h1>
          <p className="muted">
            মনে হচ্ছে আপনি এখনো কোনো অর্ডার করেননি। শপে গিয়ে পছন্দের
            প্রোডাক্টটি অর্ডার করুন।
          </p>
          <p><Link href={backHref} className="btn">শপে ফিরুন</Link></p>
        </div>
      </main>
    );
  }

  return (
    <main>
      <div className="thanks-wrap">
        <div className="thanks-icon">✅</div>
        <h1>{thankYou?.title || 'ধন্যবাদ! আপনার অর্ডারটি সফলভাবে গৃহীত হয়েছে'}</h1>
        <p className="muted">
{thankYou?.message
            || `${order.shopName || shopName} — শীঘ্রই কল করে অর্ডারটি কনফার্ম করা হবে। পণ্য হাতে পেয়ে ক্যাশ পেমেন্ট করলেই চলবে।`}
        </p>
        <div className="card thanks-box">
          <div className="co-sum-row">
            <span>অর্ডার আইডি</span><strong>{order.orderId.slice(0, 8)}…</strong>
          </div>
          {order.items.map((it, i) => (
            <div key={i} className="co-sum-line">
              <span>
                {it.name}
                {it.variant ? <small>{it.variant}</small> : null}
              </span>
              <span>×{it.quantity}</span>
              <b>৳{it.price * it.quantity}</b>
            </div>
          ))}
          <div className="co-sum-row"><span>সাবটোটাল</span><span>৳{order.subtotal}</span></div>
          <div className="co-sum-row">
            <span>ডেলিভারি চার্জ{order.areaLabel ? ` (${order.areaLabel})` : ''}</span>
            <span>{order.deliveryCharge === 0 ? <b className="ok">ফ্রি</b> : `৳${order.deliveryCharge}`}</span>
          </div>
          {order.savings > 0 && (
            <div className="co-sum-row co-save"><span>মোট সাশ্রয়</span><span>− ৳{order.savings}</span></div>
          )}
          <div className="co-sum-row co-total">
            <span>সর্বমোট (ক্যাশ অন ডেলিভারি)</span><span>৳{order.total}</span>
          </div>
        </div>
        <p><Link href={backHref} className="btn">আরো কিনুন</Link></p>
      </div>
    </main>
  );
}
