// Phase 40 — visible demo template cards for the dashboard picker
// (homepage reads settings server-side). Public: names/photos/links
// only, exactly what the homepage already shows everyone.
import { NextResponse } from 'next/server';
import { getSettings } from '@/lib/settings';
import { demoPreviewHref } from '@/lib/demo-templates';

export const dynamic = 'force-dynamic';

export async function GET() {
  const settings = await getSettings();
  const demoTemplates = settings.demoTemplates
    .filter((t) => t.visible)
    .map((t) => ({ ...t, previewHref: demoPreviewHref(t) }));
  return NextResponse.json({ ok: true, demoTemplates });
}
