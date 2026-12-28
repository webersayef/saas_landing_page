import Link from 'next/link';
import ProductForm from '../ProductForm';

export default function NewProductPage() {
  return (
    <>
      <div className="page-head">
        <h1 className="page-title">নতুন প্রোডাক্ট</h1>
        <Link className="dash-btn alt" href="/dashboard/products/new">+ Add New Product</Link>
        <Link className="dash-btn alt" href="/dashboard/products">← প্রোডাক্ট তালিকা</Link>
      </div>
      <ProductForm initial={null} />
    </>
  );
}
