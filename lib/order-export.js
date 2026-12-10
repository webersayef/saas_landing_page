// Order export helpers (Phase 6A) — CSV export + invoice data,
// ported from the demo's OrdersTable csvEscape / invoice sheet logic.
// PURE module: shared by the dashboard client and unit tests.
import { statusLabel } from './order-status.js';

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const CSV_HEADERS = [
  'Order ID', 'Date', 'Customer', 'Phone', 'Address', 'Product',
  'Quantity', 'Subtotal (BDT)', 'Delivery (BDT)', 'Total (BDT)',
  'Status', 'Courier', 'Consignment ID',
];

// Item lines for display/invoice: the stored items snapshot when the
// order has one; legacy orders (pre-6A) synthesise a single line from
// quantity/total so their invoice still adds up.
export function invoiceLines(order) {
  if (Array.isArray(order?.items) && order.items.length) {
    return order.items.map((it) => ({
      name: String(it.name || 'প্রোডাক্ট'),
      price: Number(it.price) || 0,
      quantity: Math.max(1, Number(it.quantity) || 1),
      variant: it.variant ? String(it.variant) : '', // Phase 9 snapshot text
    }));
  }
  const qty = Math.max(1, Number(order?.quantity) || 1);
  const total = Number(order?.total) || 0;
  return [{ name: 'প্রোডাক্ট', price: qty > 0 ? Math.round(total / qty) : total, quantity: qty }];
}

export function invoiceTotals(order) {
  const lines = invoiceLines(order);
  const linesTotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const deliveryCharge = Number(order?.deliveryCharge) || 0;
  const subtotal = order?.subtotal != null ? Number(order.subtotal) : linesTotal;
  const total = order?.total != null ? Number(order.total) : subtotal + deliveryCharge;
  return { lines, subtotal, deliveryCharge, total };
}

export function ordersToCsv(orders) {
  const rows = (orders || []).map((o) => {
    const { lines, subtotal, deliveryCharge } = invoiceTotals(o);
    return [
      o.id,
      o.createdAt ? new Date(o.createdAt).toISOString() : '',
      o.customerName || '',
      o.phone || '',
      o.address || '',
      lines.map((l) => l.name).join('; '),
      o.quantity ?? lines.reduce((s, l) => s + l.quantity, 0),
      subtotal,
      deliveryCharge,
      o.total ?? '',
      statusLabel(o.status),
      o.courierProvider || '',
      o.courierConsignmentId || '',
    ].map(csvEscape).join(',');
  });
  return [CSV_HEADERS.map(csvEscape).join(','), ...rows].join('\n');
}
