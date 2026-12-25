'use client';
// Phase 42 — pricing tabs (১/২/৩ পেজ) × 4 boxes, approved v2 design.
// Used on the homepage (CTA → register/login → payment, or straight
// to payment when logged in) and in dashboard billing (upgrade /
// downgrade with the same packages + manual payment).
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const bn = (n) => Number(n || 0).toLocaleString('bn-BD');

const ICONS = {
  shield: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>,
  check: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>,
};

export default function PricingPackages({
  packages, loggedIn = false, currentPackageId = '', compact = false, onSelect = null,
}) {
  const [tab, setTab] = useState(1);
  const tabsRef = useRef(null);
  const [thumb, setThumb] = useState({ left: 5, width: 0 });

  useEffect(() => {
    const place = () => {
      const btn = tabsRef.current?.querySelectorAll('button')[tab - 1];
      if (btn) setThumb({ left: btn.offsetLeft, width: btn.offsetWidth });
    };
    place();
    window.addEventListener('resize', place);
    document.fonts?.ready?.then(place).catch(() => {});
    return () => window.removeEventListener('resize', place);
  }, [tab]);

  const boxes = (packages || []).filter((p) => p.pages === tab);
  const tabMeta = [
    [1, '১টা পেজ', 'শুরু করার জন্য'],
    [2, '২টা পেজ', 'দুই প্রোডাক্টের জন্য'],
    [3, '৩টা পেজ', 'বড় ব্যবসার জন্য'],
  ];

  return (
    <div className={`pkg-wrap${compact ? ' pkg-compact' : ''}`}>
      <div className="pkg-tabs" ref={tabsRef} role="tablist" aria-label="পেজ সংখ্যা">
        <span className="pkg-thumb" style={{ left: thumb.left, width: thumb.width }} />
        {tabMeta.map(([n, label, sub]) => (
          <button key={n} type="button" role="tab" aria-selected={tab === n}
            className={tab === n ? 'on' : ''} onClick={() => setTab(n)}>
            {label}<small>{sub}</small>
          </button>
        ))}
      </div>
      <div className="pkg-grid" key={tab}>
        {boxes.map((p, i) => {
          const unlimited = p.orderLimit === null;
          const popular = p.popular || i === 1;
          const current = currentPackageId && p.id === currentPackageId;
          const payHref = `/dashboard/wallet?package=${encodeURIComponent(p.id)}#packages`;
          const href = loggedIn
            ? payHref
            : `/register?next=${encodeURIComponent(payHref)}`;
          return (
            <article className={`pkg-card${popular ? ' pop' : ''}`} key={p.id}>
              {popular && <span className="pkg-tag">সবচেয়ে জনপ্রিয়</span>}
              {current && <span className="pkg-tag pkg-tag-current">বর্তমান প্যাকেজ</span>}
              <div className="pkg-plan">{bn(p.pages)}টা পেজ প্যাকেজ</div>
              <h3 className="pkg-orders">
                {unlimited ? 'আনলিমিটেড অর্ডার' : `${bn(p.orderLimit)} অর্ডার`}
                <small> / মাসে</small>
              </h3>
              <div className="pkg-price">৳{bn(p.price)}<small> / মাস</small></div>
              <div className="pkg-per">
                {unlimited
                  ? 'লিমিটের চিন্তা ছাড়াই বিক্রি করুন'
                  : `অর্ডারপ্রতি মাত্র ৳${bn((p.price / p.orderLimit).toFixed(2))}`}
              </div>
              <ul>
                <li>
                  <span className="pkg-ic">{ICONS.check}</span>
                  {bn(p.pages)}টা ল্যান্ডিং পেজ
                </li>
                {(p.features || []).map((f) => {
                  const hot = f.includes('ফেক অর্ডার');
                  return (
                    <li key={f} className={hot ? 'hot' : ''}>
                      <span className="pkg-ic">{hot ? ICONS.shield : ICONS.check}</span>
                      {f}
                    </li>
                  );
                })}
                <li>
                  <span className="pkg-ic">{ICONS.check}</span>
                  {unlimited ? 'আনলিমিটেড' : bn(p.orderLimit)} অর্ডার প্রতি মাসে (সব পেজ মিলিয়ে)
                </li>
              </ul>
              {current ? (
                <span className="pkg-cta pkg-cta-current">এই প্যাকেজটাই চলছে</span>
              ) : onSelect ? (
                <button type="button" className="pkg-cta pkg-cta-btn"
                  onClick={() => onSelect(p.id)}>এই প্যাকেজটা নিতে চাই</button>
              ) : (
                <Link className="pkg-cta" href={href}>এই প্যাকেজটা নিতে চাই</Link>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
