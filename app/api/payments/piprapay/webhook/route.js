import { NextResponse } from 'next/server';
import { processPipraPayPayment } from '@/lib/subscription';

// PipraPay webhook: body carries pp_id; we never trust it — the
// handler re-verifies server-side before crediting (idempotent).
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const ppId = body.pp_id || body.data?.pp_id || '';
  try {
    const r = await processPipraPayPayment(String(ppId));
    return NextResponse.json({ ok: r.ok, reason: r.reason });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}
