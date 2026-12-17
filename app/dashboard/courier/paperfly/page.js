// Phase 41: courier settings live in tabs on /dashboard/courier —
import { redirect } from 'next/navigation';
export default function CourierProviderRedirect() {
  redirect('/dashboard/courier?tab=paperfly');
}
