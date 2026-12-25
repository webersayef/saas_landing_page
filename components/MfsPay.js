'use client';
import { useEffect, useState } from 'react';
import { MFS_LOGOS } from '../lib/mfs-logos-data.js';

// Phase 47 — payment POPUP (owner 2026-12-25): Recharge / package
// click opens a popup, not a page section. Amount prefilled (current
// or selected package price), custom amount editable, optional
// package select. bKash/Nagad/Rocket logo cards; clicking one
// expands its instructions below (steps, Send Money number + copy,
// amount). Confirm starts auto PipraPay checkout — no TrxID needed.
const METHODS = [
  { id: 'bKash', name: 'বিকাশ', color: '#e2136e' },
  { id: 'Nagad', name: 'নগদ', color: '#f6921e' },
  { id: 'Rocket', name: 'রকেট', color: '#8c3494' },
];
const bn = (n) => Number(n || 0).toLocaleString('bn-BD');

export function MfsLogo({ id, size = 40 }) {
  return <img className="mfs-logo" src={MFS_LOGOS[id]} alt={`${id} logo`}
    style={{ height: size }} />;
}

export default function MfsPay({ numbers, method, onMethod, amount }) {
  const [copied, setCopied] = useState(false);
  const avail = METHODS.filter((m) => numbers?.[m.id]);
  const active = avail.find((m) => m.id === method) || avail[0];
  if (!active) return null;
  const number = numbers[active.id];
  const steps = [
    `${active.name} অ্যাপ খুলুন`,
    'Send Money বেছে নিন',
    `নিচের নম্বরে ৳${bn(amount)} পাঠান`,
    'PIN দিয়ে কনফার্ম করুন',
  ];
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
            aria-checked={active.id === m.id} aria-label={m.name}
            className={`mfs-card${active.id === m.id ? ' on' : ''}`}
            style={{ '--mfs': m.color }}
            onClick={() => onMethod(m.id)}>
            <MfsLogo id={m.id} size={52} />
            <span className="mfs-check" aria-hidden="true">✓</span>
          </button>
        ))}
      </div>
      <div className="mfs-panel" key={active.id} style={{ '--mfs': active.color }}>
        <div className="mfs-panel-head">
          <b>{active.name}-এ পেমেন্ট করুন</b>
          <span className="mfs-amt">৳{bn(amount)}</span>
        </div>
        <ol className="mfs-steps">
          {steps.map((s, i) => (
            <li key={s}><span className="mfs-step-n">{bn(i + 1)}</span>{s}</li>
          ))}
        </ol>
        <div className="mfs-number">
          <span className="mfs-number-label">Send Money নম্বর</span>
          <b className="mfs-number-value">{number}</b>
          <button type="button" className="mfs-copy" onClick={copy}>
            {copied ? 'কপি হয়েছে ✓' : 'নম্বর কপি করুন'}
          </button>
        </div>
        <p className="mfs-note">টাকা পাঠালেই অটো যাচাই হয়ে যাবে — TrxID দেওয়ার দরকার নেই।</p>
      </div>
    </div>
  );
}

export function PayPopup({
  open, onClose, title = 'রিচার্জ করুন', numbers, packages = [],
  packageId, onPackage, amount, onAmount, busy, error, onConfirm,
}) {
  const [method, setMethod] = useState('bKash');
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  const valid = Number(amount) >= 10;
  return (
    <div className="pay-pop-backdrop" onClick={onClose}>
      <div className="pay-pop" role="dialog" aria-modal="true" aria-label={title}
        onClick={(e) => e.stopPropagation()}>
        <div className="pay-pop-head">
          <div>
            <h2>{title}</h2>
            <p>বিকাশ / নগদ / রকেট — টাকা পাঠালেই অটো চালু</p>
          </div>
          <button type="button" className="pay-pop-x" aria-label="বন্ধ করুন"
            onClick={onClose}>×</button>
        </div>
        <div className="pay-pop-body">
          {packages.length > 0 && (
            <div className="field">
              <label htmlFor="pay-pop-pkg">প্যাকেজ (চাইলে বদলাতে পারেন)</label>
              <select id="pay-pop-pkg" value={packageId || ''}
                onChange={(e) => onPackage(e.target.value)}>
                <option value="">কাস্টম পরিমাণ (ওয়ালেটে জমা)</option>
                {packages.map((x) => (
                  <option key={x.id} value={x.id}>{x.name} — ৳{bn(x.price)}/মাস</option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="pay-pop-amount">পরিমাণ (টাকা)</label>
            <div className="pay-pop-amount">
              <span>৳</span>
              <input id="pay-pop-amount" type="number" min="10" inputMode="numeric"
                value={amount} onChange={(e) => onAmount(e.target.value)} />
            </div>
          </div>
          <MfsPay numbers={numbers} method={method} onMethod={setMethod}
            amount={Number(amount) || 0} />
          {error && <p className="form-error">{error}</p>}
          <button className="cta-btn add-btn pay-btn pay-pop-confirm" type="button"
            disabled={busy || !valid}
            onClick={() => onConfirm({ method, amount: Number(amount), packageId })}>
            {busy ? 'পেমেন্ট পেজ খুলছে…' : `কনফার্ম করুন — ৳${bn(amount)}`}
          </button>
          <p className="pay-pop-secure">🔒 নিরাপদ পেমেন্ট পেজে গিয়ে টাকা পাঠালেই অটোমেটিক যোগ হয়ে যাবে</p>
        </div>
      </div>
    </div>
  );
}
