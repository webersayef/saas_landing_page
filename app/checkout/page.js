import { redirect } from 'next/navigation';
import { getTenantUser } from '@/lib/auth-server';
import { getSettings } from '@/lib/settings';
import PackageCheckout from '@/components/PackageCheckout';
export const dynamic='force-dynamic';
export default async function CheckoutPage({searchParams}){
 const sp=await searchParams; const packageId=String(sp?.package||'');
 const user=await getTenantUser().catch(()=>null);
 if(!user) redirect(`/register?next=${encodeURIComponent(`/checkout${packageId?`?package=${encodeURIComponent(packageId)}`:''}`)}`);
 const settings=await getSettings();
 return <PackageCheckout packages={settings.packages} initialId={packageId}
  user={{name:user.name||user.shopName||'',email:user.email||'',whatsapp:user.modules?.whatsapp||''}}/>;
}
