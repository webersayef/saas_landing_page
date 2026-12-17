// Phase 40 — demo thank-you after ordering on a template preview.
// Same ThankYou component as a real shop; no pixel/tracking (there
// is no tenant), summary slug-checked against preview-<templateId>.
import { notFound } from 'next/navigation';
import ThankYou from '@/components/ThankYou';
import { TEMPLATES, templateDesignDefaults } from '@/lib/templates';
import { getPreviewData } from '@/lib/preview-data';
import { getPageSettings } from '@/lib/page-settings';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { templateId } = await params;
  const t = TEMPLATES.find((x) => x.id === templateId);
  return {
    title: t ? `ধন্যবাদ — ${t.name} প্রিভিউ` : 'প্রিভিউ পাওয়া যায়নি',
    robots: { index: false, follow: false },
  };
}

export default async function PreviewThankYou({ params }) {
  const { templateId } = await params;
  const template = TEMPLATES.find((x) => x.id === templateId);
  if (!template) notFound();
  const demo = getPreviewData(templateId);
  const page = { design: templateDesignDefaults(templateId) };
  return (
    <ThankYou thankYou={getPageSettings(page).thankYou}
      slug={`preview-${templateId}`} shopName={demo.shopName} pixelId=""
      backHrefProp={`/preview/${templateId}`} />
  );
}
