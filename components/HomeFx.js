'use client';

import { useEffect } from 'react';

// Homepage scroll-reveal: adds .in to .reveal elements as they enter
// the viewport. No library, one IntersectionObserver. Content is
// visible without JS too (CSS only hides when .fx-on is set here).
export default function HomeFx() {
  useEffect(() => {
    const root = document.querySelector('.mkt');
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.classList.add('fx-on');
    const els = root.querySelectorAll('.reveal');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
