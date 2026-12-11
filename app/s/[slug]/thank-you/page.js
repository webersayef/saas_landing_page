import { notFound } from 'next/navigation';
import { getPageBySlug, getUserById } from '@/lib/store';
import ThankYou from '@/components/ThankYou';
import { storefrontMetadata } from '@/lib/site-settings';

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
  const pixelId = (owner?.pixelId || '').replace(/[^0-9]/g, '');
  return (
    <>
      {pixelId && (
        <script
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');`,
          }}
        />
      )}
      <ThankYou slug={page.slug} shopName={owner?.shopName || page.title} pixelId={pixelId} />
    </>
  );
}
