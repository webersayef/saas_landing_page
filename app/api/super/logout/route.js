import { NextResponse } from 'next/server';
import { SUPER_COOKIE } from '@/lib/auth';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SUPER_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
