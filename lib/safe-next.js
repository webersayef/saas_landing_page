// Phase 42: safe internal redirect target after login/register
// (package CTA → auth → back to the selected package payment).
export function safeNext(raw, fallback = '/dashboard') {
  const s = String(raw || '');
  if (!s.startsWith('/') || s.startsWith('//') || s.includes('\\')) return fallback;
  if (/[\s<>"']/.test(s)) return fallback;
  return s.slice(0, 300);
}
