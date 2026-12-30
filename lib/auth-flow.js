// Auth flows (register + email verification, resend, login) — pure-ish
// logic over lib/store.js + lib/mailer.js, with NO next/* imports so the
// route handlers stay thin wrappers and this file is unit-testable.
//
// Security notes:
//  • Verification codes are 6 digits, stored ONLY as a SHA-256 hash,
//    expire after 10 minutes, and are invalidated after 5 wrong tries.
//  • Login counts consecutive failures on the user record; 5 fails lock
//    the account for 10 minutes. All state lives on the user record, so
//    it works identically in the JSON and Supabase backends.
//  • Pre-existing users (seed/demo, Phase 1/2 signups) have no
//    emailVerified field — they are treated as verified everywhere.
//    Only registerWithVerification() creates unverified users.
//  • Phase 15: email-OTP verification sits behind ONE switch —
//    REQUIRE_EMAIL_VERIFICATION. Only the exact value 'true' turns
//    it ON; unset/anything else = OFF (the current state, while real
//    email sending is not ready yet). OFF: registration creates an
//    ACTIVE account and the route sets the session cookie right away
//    (auto-login), and legacy pending accounts may log in. All the
//    code machinery below stays intact for launch: set
//    REQUIRE_EMAIL_VERIFICATION=true in Vercel + redeploy.
import crypto from 'node:crypto';
import {
  createUser, getUserByEmail, updateUser,
} from './store.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { sendEmail } from './mailer.js';
import { otpEmailHtml } from './email-templates.js';
import { isRegistrationOpen } from './settings.js';
import { isTrustedDevice } from './trusted-device.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_VERIFY_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MS = 10 * 60 * 1000;
export const MIN_PASSWORD_LEN = 8;

const GENERIC_LOGIN_ERROR = 'ইমেইল বা পাসওয়ার্ড ভুল।';
const GENERIC_CODE_ERROR = 'কোডটি সঠিক নয়। আবার চেষ্টা করুন।';

export const isVerified = (u) => !!u && u.emailVerified !== false;
export const isPending = (u) => !!u && (u.status === 'pending' || u.emailVerified === false);

// The Phase 15 switch — read at call time so tests (and a redeploy
// with a changed env) take effect without code changes.
export const emailVerificationRequired = () =>
  process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
// Phase 44: OTP only bites when real email can actually be sent.
// REQUIRE_EMAIL_VERIFICATION=true WITHOUT RESEND_API_KEY must never
// lock anyone out (codes would queue unsent) — register/login then
// behave as verification-off, and Super Admin shows a Bangla notice.
export const otpEnabled = () =>
  emailVerificationRequired() && !!process.env.RESEND_API_KEY;

/* ---------------- verification codes ---------------- */

export function generateVerifyCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}
export function hashVerifyCode(code) {
  return crypto.createHash('sha256').update(String(code || '')).digest('hex');
}
function codeMatches(code, storedHash) {
  if (!storedHash) return false;
  const a = Buffer.from(hashVerifyCode(code));
  const b = Buffer.from(String(storedHash));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Fresh verify-* field set for a user record (new code, attempts reset).
function freshVerifyFields(now = Date.now()) {
  const code = generateVerifyCode();
  return {
    code,
    fields: {
      verifyCodeHash: hashVerifyCode(code),
      verifyCodeExpiresAt: new Date(now + CODE_TTL_MS).toISOString(),
      verifyAttempts: 0,
      verifySentAt: new Date(now).toISOString(),
    },
  };
}
const CLEAR_VERIFY_FIELDS = {
  verifyCodeHash: null, verifyCodeExpiresAt: null, verifyAttempts: 0, verifySentAt: null,
};

async function sendVerifyEmail(user, code) {
  await sendEmail({
    userId: user.id,
    to: user.email,
    kind: 'verify',
    subject: 'আপনার ভেরিফিকেশন কোড — FunnelBD',
    html: otpEmailHtml({ name: user.name, code, purpose: 'verify' }),
    body:
`আসসালামু আলাইকুম ${user.name || ''},

FunnelBD-তে অ্যাকাউন্ট খোলার জন্য ধন্যবাদ।
আপনার ইমেইল ভেরিফিকেশন কোড:

    ${code}

কোডটি ১০ মিনিটের মধ্যে ব্যবহার করুন। কোডটি কারো সাথে শেয়ার করবেন না।
আপনি যদি অ্যাকাউন্ট খোলার চেষ্টা না করে থাকেন, এই ইমেইলটি উপেক্ষা করুন।

— FunnelBD টিম`,
  });
}

/* ---------------- register ---------------- */

// Returns { status, body, user? }.
//  • Verification ON: the user exists as UNVERIFIED (status 'pending'),
//    a code has been emailed, NO session is made (user unset).
//  • Verification OFF (Phase 15 default): the account is ACTIVE +
//    verified immediately and `user` is set — the route turns it into
//    a session cookie, so registration lands straight in /dashboard.
export async function registerWithVerification({ name, email, password, confirmPassword, whatsapp, shopName }) {
  // Super Admin can close signups (Phase 5 site setting) — checked
  // before anything else; existing users can still log in.
  if (!(await isRegistrationOpen())) {
    return {
      status: 403,
      body: { error: 'নতুন রেজিস্ট্রেশন আপাতত বন্ধ আছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।', registrationClosed: true },
    };
  }
  const cleanName = String(name || '').trim();
  // Phase 44: no shop name at signup (legacy shopName still accepted
  // and stored when an old client sends it).
  const cleanShop = String(shopName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanWhatsapp = String(whatsapp || '').replace(/[\s\-()]+/g, '')
    .replace(/^\+880/, '0').replace(/^880(?=1\d{9}$)/, '0');
  if (!cleanName || !cleanEmail || !password || !cleanWhatsapp) {
    return { status: 400, body: { error: 'সব ঘর পূরণ করুন — সম্পূর্ণ নাম, ইমেইল, পাসওয়ার্ড ও WhatsApp নম্বর লাগবে।' } };
  }
  if (!/^01[3-9]\d{8}$/.test(cleanWhatsapp)) {
    return { status: 400, body: { error: 'সঠিক WhatsApp নম্বর দিন (যেমন: 01712345678)।' } };
  }
  if (confirmPassword !== undefined && String(confirmPassword) !== String(password)) {
    return { status: 400, body: { error: 'দুই পাসওয়ার্ড মিলছে না — আবার লিখুন।' } };
  }
  if (!EMAIL_RE.test(cleanEmail)) {
    return { status: 400, body: { error: 'সঠিক ইমেইল ঠিকানা দিন।' } };
  }
  if (String(password).length < MIN_PASSWORD_LEN) {
    return { status: 400, body: { error: `পাসওয়ার্ড কমপক্ষে ${MIN_PASSWORD_LEN} অক্ষরের হতে হবে।` } };
  }
  const existing = await getUserByEmail(cleanEmail);
  if (existing && isVerified(existing)) {
    return { status: 409, body: { error: 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। লগইন করুন।' } };
  }
  if (!otpEnabled()) {
    // Verification OFF: no code, no email — active account + session.
    // A legacy pending email is NOT re-registered here (that would let
    // anyone reset its password without proving inbox ownership);
    // its owner simply logs in, which activates it (see login below).
    if (existing) {
      return { status: 409, body: { error: 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। লগইন করুন।' } };
    }
    const user = await createUser({
      name: cleanName, email: cleanEmail, shopName: cleanShop,
      passwordHash: hashPassword(password),
      emailVerified: true, status: 'active',
      modules: { whatsapp: cleanWhatsapp },
    });
    return { status: 200, body: { ok: true }, user };
  }
  const { code, fields } = freshVerifyFields();
  let user;
  if (existing) {
    // Same email still pending: refresh the profile + password and send
    // a fresh code instead of dead-ending the signup.
    user = await updateUser(existing.id, {
      name: cleanName, shopName: cleanShop,
      passwordHash: hashPassword(password), ...fields,
      modules: { ...(existing.modules || {}), whatsapp: cleanWhatsapp },
    });
  } else {
    user = await createUser({
      name: cleanName, email: cleanEmail, shopName: cleanShop,
      passwordHash: hashPassword(password),
      emailVerified: false, status: 'pending', ...fields,
      modules: { whatsapp: cleanWhatsapp },
    });
  }
  await sendVerifyEmail(user, code);
  return { status: 200, body: { ok: true, needsVerification: true } };
}

/* ---------------- verify ---------------- */

export async function verifyEmailCode({ email, code }) {
  const user = await getUserByEmail(email || '');
  if (!user || isVerified(user) || !user.verifyCodeHash) {
    return { status: 400, body: { error: GENERIC_CODE_ERROR } };
  }
  const now = Date.now();
  if (user.verifyCodeExpiresAt && new Date(user.verifyCodeExpiresAt).getTime() < now) {
    return { status: 400, body: { error: 'কোডটির মেয়াদ শেষ হয়ে গেছে। নতুন কোড পাঠিয়ে আবার চেষ্টা করুন।' } };
  }
  if (!codeMatches(code, user.verifyCodeHash)) {
    const attempts = (user.verifyAttempts || 0) + 1;
    if (attempts >= MAX_VERIFY_ATTEMPTS) {
      await updateUser(user.id, { verifyAttempts: attempts, verifyCodeHash: null, verifyCodeExpiresAt: null });
      return { status: 400, body: { error: 'অনেকবার ভুল কোড দেওয়া হয়েছে — কোডটি বাতিল করা হলো। নতুন কোড পাঠান।' } };
    }
    await updateUser(user.id, { verifyAttempts: attempts });
    return { status: 400, body: { error: GENERIC_CODE_ERROR } };
  }
  const fresh = await updateUser(user.id, {
    emailVerified: true, status: 'active', ...CLEAR_VERIFY_FIELDS,
  });
  return { status: 200, body: { ok: true, verified: true }, user: fresh || user };
}

/* ---------------- resend ---------------- */

export async function resendVerifyCode({ email }) {
  const user = await getUserByEmail(email || '');
  // Constant shape: unknown / already-verified emails get a plain ok so
  // the endpoint cannot be used to probe which emails are registered.
  if (!user || isVerified(user)) {
    return { status: 200, body: { ok: true } };
  }
  const now = Date.now();
  const sentAt = user.verifySentAt ? new Date(user.verifySentAt).getTime() : 0;
  const waitMs = RESEND_COOLDOWN_MS - (now - sentAt);
  if (sentAt && waitMs > 0) {
    return {
      status: 429,
      body: { error: 'কিছুক্ষণ অপেক্ষা করুন — নতুন কোড একটু পর আবার পাঠানো যাবে।', retryAfter: Math.ceil(waitMs / 1000) },
    };
  }
  const { code, fields } = freshVerifyFields(now);
  const updated = await updateUser(user.id, fields);
  await sendVerifyEmail(updated || user, code);
  return { status: 200, body: { ok: true, resent: true } };
}

/* ---------------- login ---------------- */

// Returns { status, body, user? } — user is set only on success (the
// route turns it into a session cookie).
export async function loginWithPassword({ email, password, trusted = false, trustedCookie = '', ip = '' }) {
  const user = await getUserByEmail(email || '');
  if (!user) {
    return { status: 401, body: { error: GENERIC_LOGIN_ERROR } };
  }
  const now = Date.now();
  if (user.lockUntil && new Date(user.lockUntil).getTime() > now) {
    return { status: 403, body: { error: 'অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে — নিরাপত্তার জন্য অ্যাকাউন্টটি ১০ মিনিটের জন্য লক করা হয়েছে। পরে আবার চেষ্টা করুন।', locked: true } };
  }
  if (!verifyPassword(password || '', user.passwordHash)) {
    const fails = (user.failedLogins || 0) + 1;
    if (fails >= MAX_FAILED_LOGINS) {
      await updateUser(user.id, { failedLogins: 0, lockUntil: new Date(now + LOCK_MS).toISOString() });
    } else {
      await updateUser(user.id, { failedLogins: fails });
    }
    return { status: 401, body: { error: GENERIC_LOGIN_ERROR } };
  }
  if (!isVerified(user) && otpEnabled()) {
    return { status: 403, body: { error: 'আপনার ইমেইল এখনো ভেরিফাই করা হয়নি। ইনবক্সে পাঠানো ৬ সংখ্যার কোড দিয়ে আগে ভেরিফাই করুন।', needsVerification: true } };
  }
  // Verification OFF: a legacy pending account logs straight in and is
  // activated on the spot, so it is never stranded (and stays active
  // even if verification is switched back on later).
  const patch = {};
  if (!isVerified(user) || user.status === 'pending') {
    Object.assign(patch, { emailVerified: true, status: 'active', ...CLEAR_VERIFY_FIELDS });
  }
  if (user.failedLogins || user.lockUntil) {
    Object.assign(patch, { failedLogins: 0, lockUntil: null });
  }
  const fresh = Object.keys(patch).length ? await updateUser(user.id, patch) : user;
  const account = fresh || user;
  // Phase 44: untrusted device/IP → email OTP before any session.
  // Trusted-device cookie (30 days, set after OTP) skips this.
  if (otpEnabled() && !trusted && !isTrustedDevice(trustedCookie, account.id, ip)) {
    const sent = await sendLoginOtp(account);
    if (sent.status !== 200) return sent;
    return { status: 200, body: { ok: true, needsLoginOtp: true } };
  }
  return { status: 200, body: { ok: true }, user: account };
}

/* ---------------- login OTP (Phase 44) ---------------- */
// Stored in modules.loginOtp {hash, expiresAt, attempts, sentAt} —
// hashed only, 10-min expiry, 5 attempts, 60s resend cooldown. No SQL.
async function sendLoginOtp(user, { force = false } = {}) {
  const prev = user.modules?.loginOtp || {};
  const now = Date.now();
  const sentAt = prev.sentAt ? new Date(prev.sentAt).getTime() : 0;
  if (!force && sentAt && now - sentAt < RESEND_COOLDOWN_MS && prev.hash) {
    return { status: 200, body: { ok: true, needsLoginOtp: true } };
  }
  if (force && sentAt && now - sentAt < RESEND_COOLDOWN_MS) {
    return { status: 429, body: { error: 'কিছুক্ষণ অপেক্ষা করুন — নতুন কোড একটু পর আবার পাঠানো যাবে।', retryAfter: Math.ceil((RESEND_COOLDOWN_MS - (now - sentAt)) / 1000) } };
  }
  const code = generateVerifyCode();
  await updateUser(user.id, {
    modules: { ...(user.modules || {}), loginOtp: {
      hash: hashVerifyCode(code),
      expiresAt: new Date(now + CODE_TTL_MS).toISOString(),
      attempts: 0, sentAt: new Date(now).toISOString(),
    } },
  });
  await sendEmail({
    userId: user.id, to: user.email, kind: 'login-otp',
    subject: 'আপনার লগইন কোড — FunnelBD',
    html: otpEmailHtml({ name: user.name, code, purpose: 'login' }),
    body: `আসসালামু আলাইকুম ${user.name || ''},\n\nনতুন ডিভাইস থেকে FunnelBD-তে লগইনের কোড:\n\n    ${code}\n\nকোডটি ১০ মিনিটের মধ্যে ব্যবহার করুন। কারো সাথে শেয়ার করবেন না। আপনি লগইনের চেষ্টা না করে থাকলে পাসওয়ার্ড বদলে ফেলুন।\n\n— FunnelBD টিম`,
  });
  return { status: 200, body: { ok: true, needsLoginOtp: true } };
}

export async function resendLoginOtp({ email }) {
  const user = await getUserByEmail(email || '');
  if (!user || !otpEnabled()) return { status: 200, body: { ok: true } };
  return sendLoginOtp(user, { force: true });
}

export async function verifyLoginOtp({ email, code }) {
  const user = await getUserByEmail(email || '');
  const otp = user?.modules?.loginOtp;
  if (!user || !otp?.hash) return { status: 400, body: { error: GENERIC_CODE_ERROR } };
  if (otp.expiresAt && new Date(otp.expiresAt).getTime() < Date.now()) {
    return { status: 400, body: { error: 'কোডটির মেয়াদ শেষ হয়ে গেছে। নতুন কোড পাঠিয়ে আবার চেষ্টা করুন।' } };
  }
  if (!codeMatches(code, otp.hash)) {
    const attempts = (otp.attempts || 0) + 1;
    const next = attempts >= MAX_VERIFY_ATTEMPTS ? null : { ...otp, attempts };
    await updateUser(user.id, { modules: { ...(user.modules || {}), loginOtp: next } });
    return { status: 400, body: { error: attempts >= MAX_VERIFY_ATTEMPTS
      ? 'অনেকবার ভুল কোড দেওয়া হয়েছে — কোডটি বাতিল করা হলো। আবার লগইন করুন।'
      : GENERIC_CODE_ERROR } };
  }
  const fresh = await updateUser(user.id, {
    modules: { ...(user.modules || {}), loginOtp: null },
  });
  return { status: 200, body: { ok: true }, user: fresh || user };
}

/* ---------------- forgot password (Phase 75) ---------------- */
// Code in modules.passwordReset {hash, expiresAt, attempts, sentAt} —
// hashed only, 10-min expiry, 5 attempts, 60s cooldown. No SQL.
// Unknown emails get the same ok shape (no account probing).
export async function requestPasswordReset({ email }) {
  const user = await getUserByEmail(email || '');
  if (!user) return { status: 200, body: { ok: true } };
  const prev = user.modules?.passwordReset || {};
  const now = Date.now();
  const sentAt = prev.sentAt ? new Date(prev.sentAt).getTime() : 0;
  if (sentAt && now - sentAt < RESEND_COOLDOWN_MS && prev.hash) {
    return { status: 429, body: { error: 'কিছুক্ষণ অপেক্ষা করুন — নতুন কোড একটু পর আবার পাঠানো যাবে।', retryAfter: Math.ceil((RESEND_COOLDOWN_MS - (now - sentAt)) / 1000) } };
  }
  const code = generateVerifyCode();
  await updateUser(user.id, {
    modules: { ...(user.modules || {}), passwordReset: {
      hash: hashVerifyCode(code),
      expiresAt: new Date(now + CODE_TTL_MS).toISOString(),
      attempts: 0, sentAt: new Date(now).toISOString(),
    } },
  });
  await sendEmail({
    userId: user.id, to: user.email, kind: 'password-reset',
    subject: 'পাসওয়ার্ড রিসেট কোড — FunnelBD',
    html: otpEmailHtml({ name: user.name, code, purpose: 'reset' }),
    body: `আসসালামু আলাইকুম ${user.name || ''},\n\nআপনার FunnelBD পাসওয়ার্ড রিসেট কোড:\n\n    ${code}\n\nকোডটি ১০ মিনিটের মধ্যে ব্যবহার করুন। কারো সাথে শেয়ার করবেন না। আপনি রিসেটের অনুরোধ না করে থাকলে ইমেইলটি উপেক্ষা করুন — পাসওয়ার্ড বদলাবে না।\n\n— FunnelBD টিম`,
  });
  return { status: 200, body: { ok: true } };
}

export async function resetPasswordWithCode({ email, code, password, confirmPassword }) {
  if (!password || String(password).length < MIN_PASSWORD_LEN) {
    return { status: 400, body: { error: `পাসওয়ার্ড কমপক্ষে ${MIN_PASSWORD_LEN} অক্ষরের হতে হবে।` } };
  }
  if (confirmPassword !== undefined && String(confirmPassword) !== String(password)) {
    return { status: 400, body: { error: 'দুই পাসওয়ার্ড মিলছে না — আবার লিখুন।' } };
  }
  const user = await getUserByEmail(email || '');
  const reset = user?.modules?.passwordReset;
  if (!user || !reset?.hash) return { status: 400, body: { error: GENERIC_CODE_ERROR } };
  if (reset.expiresAt && new Date(reset.expiresAt).getTime() < Date.now()) {
    return { status: 400, body: { error: 'কোডটির মেয়াদ শেষ হয়ে গেছে। নতুন কোড পাঠিয়ে আবার চেষ্টা করুন।' } };
  }
  if (!codeMatches(code, reset.hash)) {
    const attempts = (reset.attempts || 0) + 1;
    const next = attempts >= MAX_VERIFY_ATTEMPTS ? null : { ...reset, attempts };
    await updateUser(user.id, { modules: { ...(user.modules || {}), passwordReset: next } });
    return { status: 400, body: { error: attempts >= MAX_VERIFY_ATTEMPTS
      ? 'অনেকবার ভুল কোড দেওয়া হয়েছে — কোডটি বাতিল করা হলো। নতুন কোড পাঠান।'
      : GENERIC_CODE_ERROR } };
  }
  await updateUser(user.id, {
    passwordHash: hashPassword(password),
    failedLogins: 0, lockUntil: null,
    modules: { ...(user.modules || {}), passwordReset: null, loginOtp: null },
  });
  return { status: 200, body: { ok: true, reset: true } };
}
