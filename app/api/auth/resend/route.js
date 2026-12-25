import { NextResponse } from 'next/server';
import { resendVerifyCode, resendLoginOtp } from '@/lib/auth-flow';

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const fn = body.purpose === 'login' ? resendLoginOtp : resendVerifyCode;
  const { status, body: out } = await fn(body);
  return NextResponse.json(out, { status });
}
