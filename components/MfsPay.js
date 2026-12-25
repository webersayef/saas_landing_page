'use client';
import { useState } from 'react';

// Phase 45 — professional MFS payment picker: bKash / Nagad / Rocket
// cards WITH brand logos; click a card → that method's instruction +
// number with copy button. Auto (PipraPay) button when enabled;
// manual TrxID form stays as fallback (rendered by the wallet page).
const METHODS = [
  {
    id: 'bKash', name: 'বিকাশ', en: 'bKash', color: '#e2136e',
    steps: ['বিকাশ অ্যাপ খুলুন', 'Send Money বেছে নিন', 'নম্বরটি বসিয়ে টাকার পরিমাণ দিন', 'PIN দিয়ে পাঠিয়ে দিন'],
  },
  {
    id: 'Nagad', name: 'নগদ', en: 'Nagad', color: '#f6921e',
    steps: ['নগদ অ্যাপ খুলুন', 'Send Money বেছে নিন', 'নম্বরটি বসিয়ে টাকার পরিমাণ দিন', 'PIN দিয়ে পাঠিয়ে দিন'],
  },
  {
    id: 'Rocket', name: 'রকেট', en: 'Rocket', color: '#8c3494',
    steps: ['রকেট অ্যাপ খুলুন', 'Send Money বেছে নিন', 'নম্বরটি বসিয়ে টাকার পরিমাণ দিন', 'PIN দিয়ে পাঠিয়ে দিন'],
  },
];

export function MfsLogo({ id, size = 40 }) {
  if (id === 'bKash') return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-label="bKash logo">
      <rect width="48" height="48" rx="11" fill="#e2136e" />
      <path d="M14 34c8 0 18-7 20-18-6 2-9 2-13-1 1 5-1 9-5 11-3 2-2 8-2 8z" fill="#fff" />
      <circle cx="31" cy="13" r="2.6" fill="#fff" />
    </svg>
  );
  if (id === 'Nagad') return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Nagad logo">
      <rect width="48" height="48" rx="11" fill="#f6921e" />
      <path d="M15 35V14l18 21V14" stroke="#fff" strokeWidth="5" fill="none"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Rocket logo">
      <rect width="48" height="48" rx="11" fill="#8c3494" />
      <path d="M24 8c6 5 8 12 6 20l-6-3-6 3c-2-8 0-15 6-20z" fill="#fff" />
      <circle cx="24" cy="19" r="3.4" fill="#8c3494" />
      <path d="M18 32l-3 7 6-3M30 32l3 7-6-3" fill="#fff" />
    </svg>
  );
}

export default function MfsPay({ numbers, amount, method, onMethod }) {
  const [copied, setCopied] = useState(false);
  const avail = METHODS.filter((m) => numbers?.[m.id]);
  const active = avail.find((m) => m.id === method) || avail[0];
  if (!active) return null;
  const number = numbers[active.id];
  async function copy() {
    try { await navigator.clipboard.writeText(number); } catch { /* manual */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  return (
    <div className="mfs-pay">
      <div className="mfs-cards" role="radiogroup" aria-label="পেমেন্ট মাধ্যম">
        {avail.map((m) => (
          <button key={m.id} type="button" role="radio"
            aria-checked={active.id === m.id}
            className={`mfs-card${active.id === m.id ? ' on' : ''}`}
            style={{ '--mfs': m.color }}
            onClick={() => onMethod(m.id)}>
            <MfsLogo id={m.id} />
            <span className="mfs-name">{m.name}</span>
            <span className="mfs-en">{m.en}</span>
          </button>
        ))}
      </div>
      <div className="mfs-panel" style={{ '--mfs': active.color }}>
        <div className="mfs-panel-head">
          <MfsLogo id={active.id} size={30} />
          <b>{active.name}-এ Send Money করুন{amount ? ` — ৳${Number(amount).toLocaleString('bn-BD')}` : ''}</b>
        </div>
        <ol className="mfs-steps">
          {active.steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
        <div className="mfs-number">
          <span className="mfs-number-label">{active.name} নম্বর</span>
          <b className="mfs-number-value">{number}</b>
          <button type="button" className="mfs-copy" onClick={copy}>
            {copied ? 'কপি হয়েছে ✓' : 'নম্বর কপি করুন'}
          </button>
        </div>
      </div>
    </div>
  );
}
