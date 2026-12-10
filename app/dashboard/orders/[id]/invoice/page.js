'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { invoiceTotals } from '@/lib/order-export';
import { statusLabel } from '@/lib/order-status';
import { IconPrinter } from '@/components/adminIcons';
import { SkeletonForm } from '@/components/Skeleton';

// Printable invoice for one order (Phase 6A, restyled in Phase 14
// dashboard parity). Print CSS hides the dashboard chrome and the
// .no-print actions so only the sheet prints.
export default function InvoicePage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/me/orders', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/me/settings', { cache: 'no-store' }).then((r) => r.json()),
    ]).then(([od, sd]) => {
      const order = (od.orders || []).find((o) => o.id === id);
      if (!order) { setNotFound(true); return; }
      setData({ order, shopName: sd.user?.shopName || 'আমার শপ' });
    }).catch(() => setNotFound(true));
  }, [id]);

  if (notFound) {
    return (
      <>
        <div className="page-head no-print">
          <h1 className="page-title">ইনভয়েস</h1>
          <Link className="dash-btn alt" href="/dashboard/orders">অর্ডার তালিকায় ফিরুন</Link>
        </div>
        <p className="admin-empty">অর্ডার পাওয়া যায়নি।</p>
      </>
    );
  }
  if (!data) return <SkeletonForm />;
  const { order: o, shopName } = data;
  const t = invoiceTotals(o);

  return (
    <>
      <div className="page-head no-print">
        <h1 className="page-title">ইনভয়েস #{String(o.id).slice(0, 8).toUpperCase()}</h1>
        <span>
          <Link className="dash-btn alt" href="/dashboard/orders">অর্ডার তালিকা</Link>{' '}
          <Link className="dash-btn alt" href={`/dashboard/orders/${o.id}`}>বিস্তারিত</Link>{' '}
          <button className="cta-btn add-btn" type="button" onClick={() => window.print()}>
            <IconPrinter size={16} /> প্রিন্ট করুন
          </button>
        </span>
      </div>
      <div className="invoice-sheet">
        <div className="invoice-head">
          <h2>{shopName}</h2>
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
                <td>{l.name}{l.variant && <div className="cell-variant">{l.variant}</div>}</td>
                <td>৳{l.price}</td><td>{l.quantity}</td><td>৳{l.price * l.quantity}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={3}>সাবটোটাল</td><td>৳{t.subtotal}</td></tr>
            <tr><td colSpan={3}>ডেলিভারি চার্জ</td><td>৳{t.deliveryCharge}</td></tr>
            <tr className="invoice-total-row">
              <td colSpan={3}><b>সর্বমোট</b></td><td><b>৳{t.total}</b></td>
            </tr>
          </tfoot>
        </table>
        <p className="invoice-thanks">ধন্যবাদ! {shopName}-এর সাথে থাকার জন্য।</p>
      </div>
    </>
  );
}
