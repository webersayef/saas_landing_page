'use client';
import { useState } from 'react';
import { MFS_LOGOS } from '../lib/mfs-logos-data.js';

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
  return <img className="mfs-logo" src={MFS_LOGOS[id]} alt={`${id} logo`}
    style={{ height: size }} />;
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
            <MfsLogo id={m.id} size={44} />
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
