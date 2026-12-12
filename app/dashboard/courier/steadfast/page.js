// Phase 23: courier settings live in tabs on /dashboard/courier —
// this old provider URL deep-links to its tab.
import { redirect } from 'next/navigation';

export default function CourierProviderRedirect() {
  redirect('/dashboard/courier?tab=steadfast');
}
