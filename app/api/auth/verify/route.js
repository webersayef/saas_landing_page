import { NextResponse } from 'next/server';
import { verifyEmailCode, verifyLoginOtp } from '@/lib/auth-flow';
import { createTenantToken, TENANT_COOKIE, sessionCookieOpts, TENANT_MAX_AGE } from '@/lib/auth';
import {
  TRUSTED_COOKIE, createTrustedToken, trustedCookieOpts, requestIp,
} from '@/lib/trusted-device';

// purpose 'login' = login OTP; default = register email verification.
// Either success logs the user in AND trusts this device for 30 days.
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const fn = body.purpose === 'login' ? verifyLoginOtp : verifyEmailCode;
  const { status, body: out, user } = await fn(body);
  const res = NextResponse.json(out, { status });
  if (user) {
    res.cookies.set(TENANT_COOKIE, createTenantToken(user.id), sessionCookieOpts(TENANT_MAX_AGE));
    res.cookies.set(TRUSTED_COOKIE, createTrustedToken(user.id, requestIp(req)), trustedCookieOpts());
  }
  return res;
}
