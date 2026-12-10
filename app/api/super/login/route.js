// Super-area login (Phase 8): two shapes on one endpoint —
//   { password }        → master login (env SUPER_ADMIN_PASSWORD,
//                         behaviour identical to before Phase 8)
//   { email, password } → named-admin login (own email + password;
//                         disabled admins and unknown emails get the
//                         same generic error; throttling in
//                         lib/admins.js superLogin)
import { NextResponse } from 'next/server';
import { createSuperToken, createAdminSuperToken, SUPER_COOKIE, sessionCookieOpts, SUPER_MAX_AGE } from '@/lib/auth';
import { superLogin } from '@/lib/admins';

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const r = await superLogin({ email: body.email, password: body.password });
  if (r.status !== 200) {
    return NextResponse.json(r.body, { status: r.status });
  }
  const token = r.session.kind === 'master'
    ? createSuperToken()
    : createAdminSuperToken(r.session.admin.id);
  const res = NextResponse.json({ ok: true, kind: r.session.kind });
  res.cookies.set(SUPER_COOKIE, token, sessionCookieOpts(SUPER_MAX_AGE));
  return res;
}
