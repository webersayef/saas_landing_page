// Phase 11: live template preview for the dashboard picker (and
// anyone with the link). Renders the REAL template — the same
// sections, theme and renderer a customer page uses — over static
// demo data (lib/preview-data.js).
// Phase 40 (owner): ordering works end-to-end here so a visitor
// feels the full customer experience — the order is a flagged DEMO
// order (settings record, auto-deleted daily), never a tenant order.
import { notFound } from 'next/navigation';
import SectionRenderer from '@/components/SectionRenderer';
import PageShell from '@/components/PageShell';
import { buildSections, getTheme, templateDesignDefaults, TEMPLATES } from '@/lib/templates';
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
  // Phase 37: preview checkout theme = the template's own accent,
  // exactly what an imported page starts with.
  const page = {
    slug: `preview-${templateId}`, title: template.name, templateId,
    demoTemplateId: templateId,
    design: templateDesignDefaults(templateId),
  };
  const delivery = getPageDelivery({ delivery: demo.delivery });
  const capture = { enabled: false, delaySeconds: 30 };
  return (
    <>
      <PageShell templateId={templateId} shopName={demo.shopName} design={page.design}>
        {visibleSections(buildSections(templateId, product)).map((section, i) => (
          <SectionRenderer key={i} index={i} section={section} page={page} product={product}
            products={[publicProduct(product)]} capture={capture} delivery={delivery}
            theme={getTheme(templateId)} contact={demo.contact} />
        ))}
      </PageShell>
    </>
  );
}
