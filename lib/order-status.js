// Order status model (Phase 6A — ported from nextjs-landing-demo's
// lib/orderStatus.js, Bangla labels only; the SaaS UI is Bangla-only so
// the demo's i18n variant is not needed).
//
// The DB can hold legacy 'confirmed' rows from Phases 1–5; they READ
// as 'processing' everywhere (map on read — no migration). New writes
// only ever use the canonical statuses below.

export const ORDER_STATUSES = [
  { value: 'pending', label: 'পেন্ডিং' },
  { value: 'on_hold', label: 'অন হোল্ড' },
  { value: 'processing', label: 'প্রসেসিং' },
  { value: 'shipped', label: 'কুরিয়ারে দেওয়া' },
  { value: 'delivered', label: 'ডেলিভার্ড' },
  { value: 'completed', label: 'সম্পন্ন' },
  { value: 'cancelled', label: 'ক্যানসেলড' },
];

export const STATUS_VALUES = ORDER_STATUSES.map((s) => s.value);

export function normalizeStatus(status) {
  const s = String(status || '');
  if (s === 'confirmed') return 'processing';
  return STATUS_VALUES.includes(s) ? s : 'pending';
}

export function statusLabel(status) {
  const found = ORDER_STATUSES.find((s) => s.value === normalizeStatus(status));
  return found ? found.label : String(status || '');
}
