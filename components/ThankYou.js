'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { thankYouSummaryFor } from '@/lib/checkout';
import { dataLayerFlags, purchaseDataLayerEvent } from '@/lib/data-layer';
import CodeBoxSection from './CodeBoxSection';

const CONFETTI_COLORS = ['#FFD700', '#FF6B35', '#BE1A05', '#4FC3F7', '#CE93D8', '#A5D6A7'];

// Phase 35: the owner's party-popper celebration, implemented as a
// tiny inline canvas animation instead of loading canvas-confetti
// from a CDN. Three light bursts, then it stops and cleans itself up.
function ThankYouConfetti() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let raf = 0;
    let particles = [];
    const timers = [];
    const started = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const burst = (count, power, drift) => {
      const originX = width / 2;
      const originY = Math.min(150, height * 0.34);
      for (let i = 0; i < count; i += 1) {
        const angle = (-Math.PI / 2) + (Math.random() - 0.5) * 2.35;
        const velocity = power * (0.45 + Math.random() * 0.75);
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * velocity + drift,
          vy: Math.sin(angle) * velocity,
          size: 4 + Math.random() * 6,
          rotation: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 0.28,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          circle: Math.random() < 0.32,
          born: performance.now(),
          life: 2600 + Math.random() * 1500,
        });
      }
    };

    burst(120, 8.4, 0);
    timers.push(window.setTimeout(() => burst(70, 6.4, 0.55), 350));
    timers.push(window.setTimeout(() => burst(50, 5.4, -0.55), 750));

    const draw = (now) => {
      ctx.clearRect(0, 0, width, height);
      particles = particles.filter((p) => now - p.born < p.life && p.y < height + 30);
      for (const p of particles) {
        p.vx *= 0.992;
        p.vy = p.vy * 0.992 + 0.075;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.spin;
        const fade = Math.min(1, (p.life - (now - p.born)) / 650);
        ctx.save();
        ctx.globalAlpha = Math.max(0, fade);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.circle) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      }
      if (particles.length || now - started < 1100) {
        raf = window.requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };
    raf = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(raf);
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="ty-confetti" aria-hidden="true" />;
}

function money(value) {
  return `৳${new Intl.NumberFormat('bn-BD', {
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)}`;
}

function orderDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('bn-BD', {
    day: 'numeric', month: 'long', year: 'numeric',
  }).format(date);
}

function ContactLine({ text }) {
  const prefix = 'ইনশাআল্লাহ,';
  if (!text.startsWith(prefix)) return <p className="ty-contact-line">{text}</p>;
  return (
    <p className="ty-contact-line">
      <span>{prefix}</span>{text.slice(prefix.length)}
    </p>
  );
}

// Thank-you view (Phase 10, the demo's /thank-you model): the
// order form stashed the SERVER-built summary in sessionStorage
// ('saas_last_order') right before navigating here. The summary
// renders ONLY when its slug matches this page — another shop's
// leftover is never shown, and nothing is fetched by order id, so
// no customer's order can be enumerated from this route.
export default function ThankYou({
  slug, shopName, pixelId, purchaseMode = 'instant', gtmId = '', thankYou = null,
  gtmDataLayer = false, gtmOrderDataLayer = false, tiktokPixelId = '', backHrefProp = null,
}) {
  const [order, setOrder] = useState(undefined); // undefined = loading
  const [backHref, setBackHref] = useState(backHrefProp || `/s/${slug}`);

  useEffect(() => {
    // On a shop host the shop lives at '/'; on the root domain at
    // '/s/<slug>'. The home button must stay on the same host.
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

  if (order === undefined) return <main className="ty-page" />;

  if (!order) {
    return (
      <main className="ty-page">
        <section className="ty-empty">
          <div className="ty-empty-icon" aria-hidden="true">🛍️</div>
          <h1>কোনো সাম্প্রতিক অর্ডার পাওয়া যায়নি</h1>
          <p>
            মনে হচ্ছে আপনি এখনো কোনো অর্ডার করেননি। শপে গিয়ে পছন্দের
            প্রোডাক্টটি অর্ডার করুন।
          </p>
          <Link href={backHref} className="ty-home-btn">হোম পেজে ফিরুন</Link>
        </section>
      </main>
    );
  }

  const title = thankYou?.title || 'ধন্যবাদ';
  const message = thankYou?.message || 'আপনার অর্ডারটি গ্রহণ করা হয়েছে।';
  const date = orderDate(order.createdAt);

  return (
    <main className="ty-page">
      <section className="ty-hero">
        <ThankYouConfetti />
        <div className="ty-popper" aria-hidden="true">🎉</div>
        <h1>
          <span aria-hidden="true">🎉</span>
          {title}
          <span aria-hidden="true">🎉</span>
        </h1>
        <p className="ty-message">{message}</p>
        {thankYou?.contactLineEnabled && thankYou?.contactLine && (
          <ContactLine text={thankYou.contactLine} />
        )}
      </section>

      <section className="ty-card" aria-label="অর্ডারের বিবরণ">
        <div className="ty-meta-grid">
          <div>
            <span>অর্ডার নম্বর</span>
            <strong>#{order.orderId.slice(0, 8).toUpperCase()}</strong>
          </div>
          {date && (
            <div>
              <span>তারিখ</span>
              <strong>{date}</strong>
            </div>
          )}
          <div>
            <span>সর্বমোট</span>
            <strong className="ty-meta-total">{money(order.total)}</strong>
          </div>
          <div>
            <span>পেমেন্ট মাধ্যম</span>
            <strong>{order.paymentMethod}</strong>
          </div>
        </div>

        <div className="ty-details">
          <h2>অর্ডারের বিবরণ</h2>
          <div className="ty-table-head" aria-hidden="true">
            <span>পণ্য</span><span>মূল্য</span>
          </div>
          {order.items.map((it, i) => (
            <div key={i} className="ty-item-row">
              <span>
                <strong>{it.name}</strong>
                <small>
                  × {new Intl.NumberFormat('bn-BD').format(it.quantity)}
                  {it.variant ? ` · ${it.variant}` : ''}
                </small>
              </span>
              <b>{money(it.price * it.quantity)}</b>
            </div>
          ))}
          <div className="ty-total-row">
            <span>সাবটোটাল</span><span>{money(order.subtotal)}</span>
          </div>
          <div className="ty-total-row">
            <span>ডেলিভারি চার্জ{order.areaLabel ? ` (${order.areaLabel})` : ''}</span>
            <span>{order.deliveryCharge === 0
              ? <b className="ty-free">ফ্রি</b> : money(order.deliveryCharge)}</span>
          </div>
          {order.savings > 0 && (
            <div className="ty-total-row ty-savings">
              <span>মোট সাশ্রয়</span><span>− {money(order.savings)}</span>
            </div>
          )}
          <div className="ty-total-row ty-grand-total">
            <span>সর্বমোট</span><span>{money(order.total)}</span>
          </div>
          <div className="ty-total-row">
            <span>পেমেন্ট মাধ্যম</span><span>{order.paymentMethod}</span>
          </div>
        </div>

        {(order.customerName || order.phone || order.address
          || order.customFields.length > 0) && (
          <div className="ty-customer-grid">
            <div className="ty-customer-box">
              <h2>কাস্টমারের তথ্য</h2>
              {order.customerName && <p><strong>{order.customerName}</strong></p>}
              {order.address && <p>{order.address}</p>}
              {order.phone && <p>{order.phone}</p>}
              {order.customFields.map((field, i) => (
                <p key={i}><span>{field.label}: </span>{field.value}</p>
              ))}
            </div>
            <div className="ty-customer-box">
              <h2>ডেলিভারি ও পেমেন্ট</h2>
              <p>{order.areaLabel || 'ডেলিভারি এলাকা নির্বাচিত'}</p>
              <p>{order.paymentMethod}</p>
              <p className="ty-pay-note">পণ্য হাতে পেয়ে টাকা পরিশোধ করুন।</p>
            </div>
          </div>
        )}

        {thankYou?.customHtml?.trim() && (
          <div className="ty-custom-html">
            <CodeBoxSection data={{ code: thankYou.customHtml }} />
          </div>
        )}

        <div className="ty-actions">
          <Link href={backHref} className="ty-home-btn">হোম পেজে ফিরুন</Link>
        </div>
      </section>
    </main>
  );
}
