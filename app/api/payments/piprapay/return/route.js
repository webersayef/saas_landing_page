import { NextResponse } from 'next/server';
import { processPipraPayPayment } from '@/lib/subscription';

// Phase 49: package payment success lands on the dashboard (access
// unlocked); deposits/pending land on wallet.
export async function GET(req) {
  const url = new URL(req.url);
  const ppId = url.searchParams.get('pp_id') || '';
  let state = 'pending';
  let isPackage = false;
  try {
    const r = await processPipraPayPayment(ppId);
    if (r.reason === 'credited' || r.reason === 'already') state = 'success';
    isPackage = r.record?.type === 'package';
  } catch { /* wallet shows pending; webhook will settle */ }
  const dest = state === 'success' && isPackage
    ? '/dashboard?payment=success'
    : `/dashboard/wallet?payment=${state}`;
  return NextResponse.redirect(new URL(dest, url.origin));
}
