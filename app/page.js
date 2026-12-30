import { priceWithPricing } from '@/lib/plans';
import { getSettings } from '@/lib/settings';
import HomePage from '@/components/HomePage';
import { getTenantUser } from '@/lib/auth-server';

// Prices come from the Super-Admin-editable config — render per request
// so a price change shows on the homepage immediately. The visible
// homepage (neon-lime system, dark/light + Bangla/English toggles)
// is components/HomePage.js; this file only feeds it live data.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const settings = await getSettings();
  // Phase 40: demo cards are owner-managed in Super Admin.
  const demoTemplates = settings.demoTemplates.filter((t) => t.visible);
  // Phase 42: logged-in visitors skip register — package CTA goes
  // straight to payment.
  const tenant = await getTenantUser().catch(() => null);
  return (
    <HomePage
      startPrice={priceWithPricing(settings.pricing, 1)}
      packages={settings.packages}
      demoTemplates={demoTemplates}
      loggedIn={!!tenant}
      supportWhatsApp={settings.supportWhatsApp}
    />
  );
}
