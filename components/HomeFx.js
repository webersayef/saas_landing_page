'use client';

import { useEffect } from 'react';

// Homepage scroll-reveal: adds .in to .reveal elements as they enter
// the viewport. No library, one IntersectionObserver. Content is
// visible without JS too (CSS only hides when .fx-on is set here).
//
// Failsafes (2026-12-28 blank-gap fix): the three big feature rows
// stayed invisible in a full-page capture — reveal must never leave
// a blank section behind. So: threshold 0 (tall elements still
// trigger), a scroll/resize sweep for anything already passed, and
// a timed sweep that reveals whatever is in/above the viewport.
export default function HomeFx() {
  useEffect(() => {
    const root = document.querySelector('.mkt');
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.classList.add('fx-on');
    const els = [...root.querySelectorAll('.reveal')];
    const show = (el) => el.classList.add('in');
    const sweep = () => {
      const limit = window.innerHeight * 1.15;
      for (const el of els) {
        if (!el.classList.contains('in') && el.getBoundingClientRect().top < limit) show(el);
      }
    };
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
        }
      }, { threshold: 0, rootMargin: '0px 0px 12% 0px' });
      els.forEach((el) => io.observe(el));
    } else {
      els.forEach(show);
    }
    sweep();
    const t1 = setTimeout(sweep, 600);
    const t2 = setTimeout(sweep, 1800);
    window.addEventListener('scroll', sweep, { passive: true });
    window.addEventListener('resize', sweep);
    return () => {
      if (io) io.disconnect();
      clearTimeout(t1); clearTimeout(t2);
      window.removeEventListener('scroll', sweep);
      window.removeEventListener('resize', sweep);
    };
  }, []);
  return null;
}
