import { notFound } from 'next/navigation';
import { getPageBySlug, listProductsByUser, getUserById } from '@/lib/store';
import { getSubscriptionStatus } from '@/lib/billing';
import SectionRenderer from '@/components/SectionRenderer';
import { visibleSections } from '@/lib/page-sections';
import { getIncompleteSettings } from '@/lib/incomplete';
import { orderableProducts, publicProduct } from '@/lib/products';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = await getPageBySlug(slug);
  return { title: page ? page.title : 'পেজ পাওয়া যায়নি' };
}

export default async function PublicPage({ params }) {
  const { slug } = await params;
  const page = await getPageBySlug(slug);
  if (!page) notFound();
  const owner = await getUserById(page.userId);
  const status = owner ? getSubscriptionStatus(owner) : 'locked';

  // Locked subscription → expiry notice (grace still serves the page).
  if (!owner || status === 'locked') {
    return (
      <main style={{ maxWidth: 560, margin: '80px auto', padding: '0 20px', textAlign: 'center' }}>
        <h1>⏰ এই পেজটির মেয়াদ শেষ হয়ে গেছে</h1>
        <p>দুঃখিত, এই শপের সাবস্ক্রিপশনের মেয়াদ শেষ হওয়ায় পেজটি আপাতত বন্ধ আছে।
           শপ কর্তৃপক্ষ নবায়ন করলেই পেজটি আবার চালু হবে।</p>
      </main>
    );
  }

  // Phase 9: the page's sellable products — the attach list when
  // present, else the legacy single product (lib/products.js).
  // Hidden products never reach the storefront; `product` (the
  // first sellable one) still drives section content fallbacks.
  const mine = await listProductsByUser(page.userId);
  const products = orderableProducts(page, mine);
  const product = products[0] || null;
  const orderProducts = products.map(publicProduct);
  // Phase 6B: the tenant's incomplete-orders capture config rides
  // down to the order form (inert when the module is off).
  const inc = getIncompleteSettings(owner);
  const capture = { enabled: inc.enabled, delaySeconds: inc.captureDelaySeconds };
  return (
    <main>
      {owner.pixelId && (
        <>
          <script
            dangerouslySetInnerHTML={{
              __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${owner.pixelId.replace(/[^0-9]/g, '')}');fbq('track','PageView');`,
            }}
          />
          <noscript>
            <img height="1" width="1" style={{ display: 'none' }} alt=""
              src={`https://www.facebook.com/tr?id=${owner.pixelId.replace(/[^0-9]/g, '')}&ev=PageView&noscript=1`} />
          </noscript>
        </>
      )}
      {visibleSections(page.sections).map((section, i) => (
        <SectionRenderer key={i} section={section} page={page} product={product}
          products={orderProducts} capture={capture} />
      ))}
      <footer style={{ textAlign: 'center', padding: 22 }} className="muted">
        {owner.shopName || page.title} — ক্যাশ অন ডেলিভারি সারা দেশে
      </footer>
    </main>
  );
}
