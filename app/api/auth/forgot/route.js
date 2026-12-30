import { NextResponse } from 'next/server';
import { requestPasswordReset } from '@/lib/auth-flow';
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const { status, body: out } = await requestPasswordReset(body);
  return NextResponse.json(out, { status });
}
