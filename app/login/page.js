import AuthForm from '@/components/AuthForm';
import { priceWithPricing } from '@/lib/plans';
import { getEffectivePricing } from '@/lib/settings';

// Start price in the brand panel follows the Super-Admin pricing config.
export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const pricing = await getEffectivePricing();
  return <AuthForm mode="login" startPrice={priceWithPricing(pricing, 1)} />;
}
