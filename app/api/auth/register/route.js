import { NextResponse } from 'next/server';
import { registerWithVerification } from '@/lib/auth-flow';
import { createTenantToken, TENANT_COOKIE, sessionCookieOpts, TENANT_MAX_AGE } from '@/lib/auth';

// Phase 15: with REQUIRE_EMAIL_VERIFICATION unset/off (current state)
// registration creates an ACTIVE account and this response carries the
// session cookie — the UI goes straight to /dashboard, no OTP screen
// and no second login. With verification ON ('true') the account is
// pending, a 6-digit code is emailed, and no cookie is set here.
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const { status, body: out, user } = await registerWithVerification(body);
  const res = NextResponse.json(out, { status });
  if (user) {
    res.cookies.set(TENANT_COOKIE, createTenantToken(user.id), sessionCookieOpts(TENANT_MAX_AGE));
  }
  return res;
}
