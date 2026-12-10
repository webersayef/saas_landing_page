'use client';
// Phase 11: the offer section's REAL ticking countdown (the source
// Watch page's live HH:MM:SS timer). Two modes:
//   • countdownHours > 0 — a rolling deadline (now + hours), the
//     classic landing-page urgency timer; resets on reload.
//   • endsAtMidnight — counts down to tonight's local midnight
//     (the older templates' flag, now an actual timer).
// Renders a placeholder until mounted so SSR HTML and the first
// client render agree (no hydration mismatch).
import { useEffect, useState } from 'react';

function deadlineFor(hours, endsAtMidnight) {
  if (hours > 0) return Date.now() + hours * 3600 * 1000;
  const d = new Date();
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}

function parts(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return [pad(h), pad(m), pad(s)];
}

export default function OfferCountdown({ countdownHours = 0, endsAtMidnight = false, label = '' }) {
  const hours = Number(countdownHours) || 0;
  const [left, setLeft] = useState(null);

  useEffect(() => {
    if (!hours && !endsAtMidnight) return undefined;
    let end = deadlineFor(hours, endsAtMidnight);
    const tick = () => {
      if (end - Date.now() <= 0 && hours > 0) end = deadlineFor(hours, false);
      setLeft(end - Date.now());
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [hours, endsAtMidnight]);

  if (!hours && !endsAtMidnight) return null;
  const [h, m, s] = left === null ? ['--', '--', '--'] : parts(left);
  const units = [[h, 'ঘণ্টা'], [m, 'মিনিট'], [s, 'সেকেন্ড']];
  return (
    <div className="cd-wrap">
      {label && <p className="cd-label">{label}</p>}
      <div className="cd-boxes" role="timer" aria-label="অফার শেষ হতে বাকি সময়">
        {units.map(([v, u], i) => (
          <span key={u} className="cd-part">
            <span className="cd-box"><b>{v}</b><span>{u}</span></span>
            {i < 2 && <span className="cd-colon">:</span>}
          </span>
        ))}
      </div>
    </div>
  );
}
