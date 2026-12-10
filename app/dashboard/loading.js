// Instant skeleton on every dashboard navigation (Phase 17) — the
// sidebar shell stays put, the main column paints this shimmer
// immediately instead of freezing on the previous screen while the
// server layout + client fetch resolve. Also lets Next prefetch
// dashboard routes down to this boundary.
import { SkeletonPage } from '@/components/Skeleton';

export default function DashboardLoading() {
  return <SkeletonPage />;
}
