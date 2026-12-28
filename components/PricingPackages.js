'use client';
// Phase 42 — pricing tabs (১/২/৩ পেজ) × 4 boxes, approved v2 design.
// Used on the homepage (CTA → register/login → payment, or straight
// to payment when logged in) and in dashboard billing (upgrade /
// downgrade with the same packages + manual payment).
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { FEATURE_EN } from '@/lib/home-i18n';

const bn = (n) => Number(n || 0).toLocaleString('bn-BD');
const en = (n) => Number(n || 0).toLocaleString('en-US');

const ICONS = {
  shield: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>,
  check: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>,
};

export default function PricingPackages({
  packages, loggedIn = false, currentPackageId = '', compact = false, onSelect = null, lang = 'bn',
}) {
  const [tab, setTab] = useState(1);
  const [selectedId, setSelectedId] = useState('');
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
  const isEn = lang === 'en';
  const num = isEn ? en : bn;
  const tabMeta = isEn ? [
    [1, '1 page', 'To get started'],
    [2, '2 pages', 'For two products'],
    [3, '3 pages', 'For bigger business'],
  ] : [
    [1, '১টা পেজ', 'শুরু করার জন্য'],
    [2, '২টা পেজ', 'দুই প্রোডাক্টের জন্য'],
    [3, '৩টা পেজ', 'বড় ব্যবসার জন্য'],
  ];

  return (
    <div className={`pkg-wrap${compact ? ' pkg-compact' : ''}`}>
      <div className="pkg-tabs" ref={tabsRef} role="tablist" aria-label={isEn ? 'Number of pages' : 'পেজ সংখ্যা'}>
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
          // Phase 66: clicking any box selects it — highlight + colorful
          // lime button move to it; default selection is the popular box.
          const selected = selectedId ? p.id === selectedId : popular;
          const current = currentPackageId && p.id === currentPackageId;
          const payHref = `/dashboard/wallet?package=${encodeURIComponent(p.id)}#packages`;
          const href = loggedIn
            ? payHref
            : `/register?next=${encodeURIComponent(payHref)}`;
          return (
            <article className={`pkg-card${selected ? ' pop sel' : ''}`} key={p.id}
              onClick={() => setSelectedId(p.id)} tabIndex={0} role="button"
              aria-pressed={selected}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(p.id); } }}>
              {popular && <span className="pkg-tag">{isEn ? 'Most popular' : 'সবচেয়ে জনপ্রিয়'}</span>}
              {current && <span className="pkg-tag pkg-tag-current">{isEn ? 'Current package' : 'বর্তমান প্যাকেজ'}</span>}
              <div className="pkg-plan">{isEn ? `${p.pages}-page package` : `${bn(p.pages)}টা পেজ প্যাকেজ`}</div>
              <h3 className="pkg-orders">
                {unlimited ? (isEn ? 'Unlimited orders' : 'আনলিমিটেড অর্ডার') : (isEn ? `${en(p.orderLimit)} orders` : `${bn(p.orderLimit)} অর্ডার`)}
                <small>{isEn ? ' / month' : ' / মাসে'}</small>
              </h3>
              <div className="pkg-price">৳{num(p.price)}<small>{isEn ? ' / month' : ' / মাস'}</small></div>
              <div className="pkg-per">
                {unlimited
                  ? (isEn ? 'Sell without worrying about limits' : 'লিমিটের চিন্তা ছাড়াই বিক্রি করুন')
                  : (isEn ? `Only ৳${(p.price / p.orderLimit).toFixed(2)} per order` : `অর্ডারপ্রতি মাত্র ৳${bn((p.price / p.orderLimit).toFixed(2))}`)}
              </div>
              <ul>
                <li>
                  <span className="pkg-ic">{ICONS.check}</span>
                  {isEn ? `${p.pages} landing page${p.pages > 1 ? 's' : ''}` : `${bn(p.pages)}টা ল্যান্ডিং পেজ`}
                </li>
                {(p.features || []).map((f) => {
                  const hot = f.includes('ফেক অর্ডার');
                  return (
                    <li key={f} className={hot ? 'hot' : ''}>
                      <span className="pkg-ic">{hot ? ICONS.shield : ICONS.check}</span>
                      {isEn ? (FEATURE_EN[f] || f) : f}
                    </li>
                  );
                })}
                <li>
                  <span className="pkg-ic">{ICONS.check}</span>
                  {isEn ? `${unlimited ? 'Unlimited' : en(p.orderLimit)} orders per month (all pages combined)` : `${unlimited ? 'আনলিমিটেড' : bn(p.orderLimit)} অর্ডার প্রতি মাসে (সব পেজ মিলিয়ে)`}
                </li>
              </ul>
              {current ? (
                <span className="pkg-cta pkg-cta-current">{isEn ? 'This package is active' : 'এই প্যাকেজটাই চলছে'}</span>
              ) : onSelect ? (
                <button type="button" className="pkg-cta pkg-cta-btn"
                  onClick={() => onSelect(p.id)}>{isEn ? 'I want this package' : 'এই প্যাকেজটা নিতে চাই'}</button>
              ) : (
                <Link className="pkg-cta" href={href}>{isEn ? 'I want this package' : 'এই প্যাকেজটা নিতে চাই'}</Link>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
