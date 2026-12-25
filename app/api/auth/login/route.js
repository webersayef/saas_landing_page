import { NextResponse } from 'next/server';
import { loginWithPassword } from '@/lib/auth-flow';
import { createTenantToken, TENANT_COOKIE, sessionCookieOpts, TENANT_MAX_AGE } from '@/lib/auth';
import { TRUSTED_COOKIE, isTrustedDevice, requestIp } from '@/lib/trusted-device';

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const ip = requestIp(req);
  // Phase 44: trusted-device cookie (30d, user+IP bound) skips OTP.
  const { status, body: out, user } = await loginWithPassword({
    ...body,
    trusted: false,
    trustedCookie: req.cookies.get(TRUSTED_COOKIE)?.value || '',
    ip,
  });
  const res = NextResponse.json(out, { status });
  if (user) {
    res.cookies.set(TENANT_COOKIE, createTenantToken(user.id), sessionCookieOpts(TENANT_MAX_AGE));
  }
  return res;
}
