// Telegram alerts (Phase 6B — ported from nextjs-landing-demo's
// lib/telegram.js). Sends via the TENANT's own bot token + chat ID
// (user.modules.incomplete — never a platform bot). Best-effort by
// design: NEVER throws and silently skips when unconfigured, so a
// Telegram outage or a missing config can never break checkout or
// lead capture. TELEGRAM_API_BASE exists so tests can point at a
// fake server.
//
// SERVER ONLY (callers pass the tenant's credentials explicitly).

export async function sendTelegramMessage({ token, chatId } = {}, text) {
  if (!token || !chatId) return { ok: false, skipped: true };
  const base = (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, '');
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`${base}/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: String(text || '') }),
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false };
      return { ok: true };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { ok: false };
  }
}
