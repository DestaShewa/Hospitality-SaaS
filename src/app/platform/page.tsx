import Link from 'next/link';
import { Plus } from 'lucide-react';
import { PlatformBusinessesTable } from '@/components/platform/platform-businesses-table';
import { PlatformForbidden } from '@/components/platform/platform-forbidden';
import { getPlatformAdminContext } from '@/modules/admin/authz';
import { getPlatformOverviewData } from '@/modules/admin/service';

export const dynamic = 'force-dynamic';

export default async function PlatformDashboardPage() {
  const context = await getPlatformAdminContext({ nextPath: '/platform' });
  if (!context.authorized) {
    return <PlatformForbidden userEmail={context.session.user.email} />;
  }

  const overview = await getPlatformOverviewData();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Platform Operations
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Onboarded Businesses
          </h1>
        </div>

        <Link
          href="/platform/businesses/new"
          className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>Create Business</span>
        </Link>
      </div>

      <dl className="grid grid-cols-1 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total Businesses
          </dt>
          <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">
            {overview.totalBusinesses}
          </dd>
        </div>

        <div className="px-5 py-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Active Workspaces
          </dt>
          <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
            {overview.activeBusinesses}
          </dd>
        </div>

        <div className="px-5 py-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Draft Onboarding
          </dt>
          <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-amber-800 dark:text-amber-300">
            {overview.draftBusinesses}
          </dd>
        </div>
      </dl>

      <PlatformBusinessesTable businesses={overview.businesses} />
    </div>
  );
}
