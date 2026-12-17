// Phase 41 — My Templates: tenant's own saved page designs,
// stored in user.modules.myTemplates (existing jsonb, no SQL).
import { sanitizeSections } from './page-sections.js';
import { cleanPageDesign } from './page-design.js';

export const MY_TEMPLATE_CAP = 20;

export function listMyTemplates(user) {
  const list = user?.modules?.myTemplates;
  return Array.isArray(list) ? list.filter((t) => t && t.id && t.name) : [];
}

export function makeMyTemplate({ id, name, page, now = new Date().toISOString() }) {
  return {
    id,
    name: String(name || page?.title || 'আমার টেমপ্লেট').trim().slice(0, 80) || 'আমার টেমপ্লেট',
    templateId: page?.templateId || 'classic-sales',
    sections: sanitizeSections(structuredClone(page?.sections || [])),
    design: page?.design ? cleanPageDesign(structuredClone(page.design)) : null,
    createdAt: now,
  };
}

export function addMyTemplate(user, tpl) {
  const list = listMyTemplates(user);
  if (list.length >= MY_TEMPLATE_CAP) return null;
  return [...list, tpl];
}

export function removeMyTemplate(user, id) {
  const list = listMyTemplates(user);
  const next = list.filter((t) => t.id !== id);
  return next.length === list.length ? null : next;
}

// Public list shape: no heavy sections payload in list responses.
export function publicMyTemplate(t) {
  return {
    id: t.id, name: t.name, templateId: t.templateId,
    sectionCount: Array.isArray(t.sections) ? t.sections.length : 0,
    createdAt: t.createdAt,
  };
}
