// Phase 40 — demo orders from template preview pages.
// A visitor ordering on /preview/<templateId> gets the full customer
// experience (checkout → thank-you), but the order is a DEMO: it is
// flagged demo:true, stored ONLY in the global settings record
// (saas_settings.data.demoOrders — no SQL, never in saas_orders, so
// it can never mix with a real tenant's orders), shown in Super
// Admin, and auto-deleted after 24 hours (pruned on every read/write
// and by the daily billing cron).

export const DEMO_ORDER_TTL_MS = 24 * 3600 * 1000;
export const DEMO_ORDER_CAP = 200;

export function pruneDemoOrders(list, now = Date.now()) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((o) => o && typeof o === 'object'
      && now - new Date(o.createdAt).getTime() < DEMO_ORDER_TTL_MS)
    .slice(-DEMO_ORDER_CAP);
}

export function cleanDemoOrder(o) {
  return {
    id: String(o.id || ''),
    demo: true,
    templateId: String(o.templateId || '').slice(0, 60),
    templateName: String(o.templateName || '').slice(0, 80),
    customerName: String(o.customerName || '').slice(0, 120),
    phone: String(o.phone || '').slice(0, 30),
    address: String(o.address || '').slice(0, 400),
    items: Array.isArray(o.items) ? o.items.slice(0, 20) : [],
    quantity: Math.max(1, Number(o.quantity) || 1),
    subtotal: Math.max(0, Number(o.subtotal) || 0),
    deliveryCharge: Math.max(0, Number(o.deliveryCharge) || 0),
    total: Math.max(0, Number(o.total) || 0),
    ip: o.ip ? String(o.ip).slice(0, 60) : null,
    createdAt: o.createdAt || new Date().toISOString(),
  };
}
