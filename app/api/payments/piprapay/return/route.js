import { NextResponse } from 'next/server';
import { processPipraPayPayment } from '@/lib/subscription';

// Customer returns from PipraPay checkout: verify, then land on wallet.
export async function GET(req) {
  const url = new URL(req.url);
  const ppId = url.searchParams.get('pp_id') || '';
  let state = 'pending';
  try {
    const r = await processPipraPayPayment(ppId);
    if (r.reason === 'credited' || r.reason === 'already') state = 'success';
  } catch { /* wallet shows pending; webhook will settle */ }
  return NextResponse.redirect(
    new URL(`/dashboard/wallet?payment=${state}`, url.origin));
}
