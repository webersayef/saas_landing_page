import { redirect } from 'next/navigation';
import { getTenantUser } from '@/lib/auth-server';
import WalletPackage from '@/components/WalletPackage';
import '../dashboard/dashboard.css';
export const dynamic='force-dynamic';
export default async function PackagesPage(){
 const user=await getTenantUser().catch(()=>null);
 if(!user) redirect('/register?next=%2Fpackages');
 return <main className="packages-fullpage">
  <header className="packages-fullpage-head">
   <a href="/dashboard">← ড্যাশবোর্ড</a><b>Funnel<span>BD</span></b>
  </header>
  <WalletPackage mode="package"/>
 </main>;
}
