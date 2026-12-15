import { notFound } from 'next/navigation';
import { getPageBySlug, getUserById } from '@/lib/store';
import ThankYou from '@/components/ThankYou';
import { storefrontMetadata } from '@/lib/site-settings';
import StorefrontTracking from '@/components/StorefrontTracking';
import { getMarketingSettings } from '@/lib/marketing';
import { getPageSettings } from '@/lib/page-settings';

export const dynamic = 'force-dynamic';

// Phase 21: same site title + favicon as the landing page itself.
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = await getPageBySlug(slug);
  const owner = page ? await getUserById(page.userId) : null;
  return storefrontMetadata(page, owner);
}

// Post-order thank-you (Phase 10 — the demo's /thank-you adapted
// to SaaS routing): /s/<slug>/thank-you on the root domain, and
// /thank-you on shop hosts (middleware rewrites it here). The
// order summary itself never comes from the server — the client
// component renders the sessionStorage summary the order form
// stashed, slug-checked — so this route exposes nothing about any
// order. Only the shop's name + pixel ride down from the server.
export default async function ThankYouPage({ params }) {
  const { slug } = await params;
  const page = await getPageBySlug(slug);
  if (!page) notFound();
  const owner = await getUserById(page.userId);
  const marketing = getMarketingSettings(owner);
  const pixelId = marketing.facebookEnabled
    ? (owner?.pixelId || '').replace(/[^0-9]/g, '') : '';
  return (
    <>
      <StorefrontTracking owner={owner} page={page} pageType="thank-you" />
      <ThankYou thankYou={getPageSettings(page).thankYou} slug={page.slug} shopName={owner?.shopName || page.title} pixelId={pixelId}
        purchaseMode={marketing.purchaseMode}
        gtmId={marketing.gtmEnabled ? marketing.gtmId : ''}
        gtmDataLayer={marketing.gtmDataLayer}
        gtmOrderDataLayer={marketing.gtmOrderDataLayer}
        tiktokPixelId={marketing.tiktokEnabled ? marketing.tiktokPixelId : ''} />
    </>
  );
}
