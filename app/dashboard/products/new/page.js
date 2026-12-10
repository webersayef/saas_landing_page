import Link from 'next/link';
import ProductForm from '../ProductForm';

export default function NewProductPage() {
  return (
    <>
      <p style={{ marginTop: 0 }}><Link href="/dashboard/products">← প্রোডাক্ট তালিকা</Link></p>
      <h1 style={{ marginTop: 4 }}>নতুন প্রোডাক্ট</h1>
      <ProductForm initial={null} />
    </>
  );
}
