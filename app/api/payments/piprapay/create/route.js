import { NextResponse } from 'next/server';
import { getTenantUser } from '@/lib/auth-server';
import { startPipraPayPayment } from '@/lib/subscription';

export async function POST(req) {
  const user = await getTenantUser().catch(() => null);
  if (!user) return NextResponse.json({ error: 'লগইন করুন।' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const origin = new URL(req.url).origin;
  try {
    const r = await startPipraPayPayment(user, { ...body, origin });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
    return NextResponse.json({ url: r.url });
  } catch (e) {
    return NextResponse.json(
      { error: `পেমেন্ট পেজ তৈরি হয়নি: ${e.message || 'আবার চেষ্টা করুন।'}` },
      { status: 502 });
  }
}
