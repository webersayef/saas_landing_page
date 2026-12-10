import { NextResponse } from 'next/server';
import { emailVerificationRequired } from '@/lib/auth-flow';

// Public auth config for the login/register UI: whether Google sign-in
// is configured (button is shown only when it is) and whether email-OTP
// verification is currently required (Phase 15 switch).
export async function GET() {
  return NextResponse.json({
    google: !!process.env.GOOGLE_CLIENT_ID,
    emailVerification: emailVerificationRequired(),
  });
}
