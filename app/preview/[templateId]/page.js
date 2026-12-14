// Phase 11: live template preview for the dashboard picker (and
// anyone with the link). Renders the REAL template — the same
// sections, theme and renderer a customer page uses — over static
// demo data (lib/preview-data.js). There is NO shop behind it: the
// order form's slug does not exist, so nothing can be ordered, and
// no tenant data is read or leaked.
import { notFound } from 'next/navigation';
import SectionRenderer from '@/components/SectionRenderer';
import PageShell from '@/components/PageShell';
import { buildSections, getTheme, TEMPLATES } from '@/lib/templates';
import { visibleSections } from '@/lib/page-sections';
import { publicProduct } from '@/lib/products';
import { getPageDelivery } from '@/lib/checkout';
import { getPreviewData } from '@/lib/preview-data';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { templateId } = await params;
  const t = TEMPLATES.find((x) => x.id === templateId);
  return {
    title: t ? `প্রিভিউ — ${t.name}` : 'প্রিভিউ পাওয়া যায়নি',
    robots: { index: false, follow: false },
  };
}

export default async function TemplatePreview({ params }) {
  const { templateId } = await params;
  const template = TEMPLATES.find((x) => x.id === templateId);
  if (!template) notFound();
  const demo = getPreviewData(templateId);
  const product = demo.product;
  const page = { slug: `preview-${templateId}`, title: template.name, templateId };
  const delivery = getPageDelivery({ delivery: demo.delivery });
  const capture = { enabled: false, delaySeconds: 30 };
  return (
    <>
      <div className="preview-banner">
        <b>টেমপ্লেট প্রিভিউ</b> — “{template.name}” ডেমো প্রোডাক্ট দিয়ে সাজানো।
        এটি আসল শপ নয়, এখান থেকে অর্ডার করা যাবে না।
      </div>
      <PageShell templateId={templateId} shopName={demo.shopName}>
        {visibleSections(buildSections(templateId, product)).map((section, i) => (
          <SectionRenderer key={i} index={i} section={section} page={page} product={product}
            products={[publicProduct(product)]} capture={capture} delivery={delivery}
            theme={getTheme(templateId)} contact={demo.contact} />
        ))}
      </PageShell>
    </>
  );
}
