'use client';
import { MFS_LOGOS } from '../lib/mfs-logos-data.js';

// Phase 45 — professional MFS payment picker: bKash / Nagad / Rocket
// cards WITH brand logos; click a card → that method's instruction +
// number with copy button. Auto (PipraPay) button when enabled;
// Auto gateway only in UI; manual backend stays hidden.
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

export default function MfsPay({ numbers, method, onMethod }) {
  const avail = METHODS.filter((m) => numbers?.[m.id]);
  const active = avail.find((m) => m.id === method) || avail[0];
  if (!active) return null;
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
          </button>
        ))}
      </div>
      <p className="mfs-note">পেমেন্ট বাটনে চাপ দিলে নিরাপদ পেমেন্ট পেজ খুলবে — সেখানে {active.name}-এ টাকা পাঠালেই অটো যাচাই হয়ে যাবে।</p>
    </div>
  );
}
