'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { invoiceTotals } from '@/lib/order-export';
import { statusLabel } from '@/lib/order-status';

// Printable invoice for one order (Phase 6A, adapted from the demo's
// order-detail invoice sheet). Print CSS in globals.css hides the
// dashboard chrome so only the sheet prints.
export default function InvoicePage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/me/orders').then((r) => r.json()),
      fetch('/api/me/settings').then((r) => r.json()),
    ]).then(([od, sd]) => {
      const order = (od.orders || []).find((o) => o.id === id);
      if (!order) { setNotFound(true); return; }
      setData({ order, shopName: sd.user?.shopName || 'আমার শপ' });
    }).catch(() => setNotFound(true));
  }, [id]);

  if (notFound) return <p>অর্ডার পাওয়া যায়নি।</p>;
  if (!data) return <p>লোড হচ্ছে…</p>;
  const { order: o, shopName } = data;
  const t = invoiceTotals(o);

  return (
    <>
      <div className="no-print" style={{ marginBottom: 14 }}>
        <button className="btn" type="button" onClick={() => window.print()}>🖨️ প্রিন্ট করুন</button>
      </div>
      <div className="invoice-sheet">
        <div className="invoice-head">
          <h2 style={{ margin: 0 }}>{shopName}</h2>
          <div>
            <div><b>ইনভয়েস</b></div>
            <div>নম্বর: {String(o.id).slice(0, 8).toUpperCase()}</div>
            <div>তারিখ: {o.createdAt ? new Date(o.createdAt).toLocaleString('bn-BD') : ''}</div>
            <div>স্ট্যাটাস: {statusLabel(o.status)}</div>
          </div>
        </div>
        <div className="invoice-customer">
          <div><b>কাস্টমার:</b> {o.customerName}</div>
          <div><b>ফোন:</b> {o.phone}</div>
          <div><b>ঠিকানা:</b> {o.address}</div>
          {o.courierConsignmentId && (
            <div><b>কুরিয়ার:</b> {o.courierProvider} — {o.courierConsignmentId}</div>
          )}
        </div>
        <table className="invoice-table">
          <thead>
            <tr><th>প্রোডাক্ট</th><th>দাম</th><th>পরিমাণ</th><th>মোট</th></tr>
          </thead>
          <tbody>
            {t.lines.map((l, i) => (
              <tr key={i}>
                <td>{l.name}{l.variant && <div className="muted">{l.variant}</div>}</td><td>৳{l.price}</td><td>{l.quantity}</td><td>৳{l.price * l.quantity}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={3}>সাবটোটাল</td><td>৳{t.subtotal}</td></tr>
            <tr><td colSpan={3}>ডেলিভারি চার্জ</td><td>৳{t.deliveryCharge}</td></tr>
            <tr><td colSpan={3}><b>সর্বমোট</b></td><td><b>৳{t.total}</b></td></tr>
          </tfoot>
        </table>
        <p className="muted" style={{ marginTop: 16 }}>ধন্যবাদ! {shopName}-এর সাথে থাকার জন্য।</p>
      </div>
    </>
  );
}
