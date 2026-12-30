import { NextResponse } from 'next/server';
import { resetPasswordWithCode } from '@/lib/auth-flow';
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const { status, body: out } = await resetPasswordWithCode(body);
  return NextResponse.json(out, { status });
}
