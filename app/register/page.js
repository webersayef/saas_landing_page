import AuthForm from '@/components/AuthForm';
import { priceWithPricing } from '@/lib/plans';
import { getSettings } from '@/lib/settings';
import { emailVerificationRequired } from '@/lib/auth-flow';

// Start price + the registration open/close switch follow the
// Super-Admin settings — render per request so changes apply at once.
export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  const settings = await getSettings();
  return (
    <AuthForm
      mode="register"
      startPrice={priceWithPricing(settings.pricing, 1)}
      registrationClosed={!settings.registrationOpen}
      verificationRequired={emailVerificationRequired()}
    />
  );
}
