// Phase 44 — trusted-device cookie (30 days). After a successful
// email-OTP (register verify or login OTP) the browser gets this
// httpOnly cookie bound to the user AND the IP hash; logins from the
// same device+IP skip OTP until it expires. A different browser,
// device or IP has no valid cookie → OTP again. Pure/testable.
import crypto from 'node:crypto';

export const TRUSTED_COOKIE = 'saas_trusted_device';
export const TRUSTED_MAX_AGE = 30 * 24 * 3600;
const TTL_MS = TRUSTED_MAX_AGE * 1000;

const secret = () => process.env.SESSION_SECRET || 'dev-only-secret-change-me';
export const ipHash = (ip) =>
  crypto.createHash('sha256').update(String(ip || '')).digest('hex').slice(0, 24);
const sign = (p) => crypto.createHmac('sha256', secret()).update(p).digest('base64url');

export function createTrustedToken(userId, ip, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({
    uid: String(userId), ip: ipHash(ip), exp: now + TTL_MS,
  })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function isTrustedDevice(cookieValue, userId, ip, now = Date.now()) {
  if (!cookieValue || typeof cookieValue !== 'string') return false;
  const dot = cookieValue.lastIndexOf('.');
  if (dot < 1) return false;
  const payload = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  const expected = sign(payload);
  if (sig.length !== expected.length
    || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return d.uid === String(userId) && d.ip === ipHash(ip) && d.exp > now;
  } catch { return false; }
}

export const trustedCookieOpts = () => ({
  httpOnly: true, sameSite: 'lax', path: '/', maxAge: TRUSTED_MAX_AGE,
  secure: process.env.NODE_ENV === 'production',
});
export const requestIp = (req) =>
  (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
  || req.headers.get('x-real-ip') || '';
