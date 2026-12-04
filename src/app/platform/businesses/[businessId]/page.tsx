import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, ChevronRight, UserCheck } from 'lucide-react';
import { PlatformForbidden } from '@/components/platform/platform-forbidden';
import { BusinessStatusIndicator } from '@/components/platform/status-indicator';
import { getPlatformAdminContext } from '@/modules/admin/authz';
import { getPlatformBusinessDetail } from '@/modules/admin/service';
import { SubscriptionManager } from '@/components/platform/subscription-manager';

export const dynamic = 'force-dynamic';

interface BusinessDetailsPageProps {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ created?: string | string[] }>;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default async function PlatformBusinessDetailPage({
  params,
  searchParams,
}: BusinessDetailsPageProps) {
  const { businessId } = await params;
  const context = await getPlatformAdminContext({
    nextPath: `/platform/businesses/${businessId}`,
  });

  if (!context.authorized) {
    return <PlatformForbidden userEmail={context.session.user.email} />;
  }

  const business = await getPlatformBusinessDetail(businessId);
  if (!business) {
    notFound();
  }

  const resolvedSearchParams = await searchParams;
  const justCreated = resolvedSearchParams.created === '1';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-stone-500">
          <Link href="/platform" className="hover:text-stone-900">
            Businesses
          </Link>
          <ChevronRight className="size-3.5" aria-hidden="true" />
          <span className="font-medium text-stone-900">{business.nameEn}</span>
        </nav>

        <Link
          href="/platform"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-100 hover:text-stone-900"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Businesses</span>
        </Link>
      </div>

      {justCreated ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <div>
            <p className="font-medium">Business onboarded and owner assigned.</p>
            <p className="mt-0.5 text-xs text-emerald-800">
              The tenant workspace and owner membership have been persisted atomically.
            </p>
          </div>
        </div>
      ) : null}

      <section className="rounded-xl border border-stone-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-stone-200 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
              {business.nameEn}
            </h1>
            {business.nameAm ? (
              <p className="mt-1 text-sm text-stone-600" lang="am">
                {business.nameAm}
              </p>
            ) : null}
          </div>

          <BusinessStatusIndicator status={business.status} />
        </div>

        <dl className="grid gap-5 px-6 py-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
              URL Slug
            </dt>
            <dd className="mt-1 font-mono text-sm text-stone-900">/{business.slug}</dd>
          </div>

          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
              Default Language
            </dt>
            <dd className="mt-1 text-sm text-stone-900">
              {business.defaultLocale === 'AM' ? 'Amharic (AM)' : 'English (EN)'}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
              Created At
            </dt>
            <dd className="mt-1 font-mono text-sm tabular-nums text-stone-900">
              {formatDateTime(business.createdAt)}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">Phone</dt>
            <dd className="mt-1 text-sm text-stone-900">{business.phone ?? '—'}</dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
              Location / Address
            </dt>
            <dd className="mt-1 text-sm text-stone-900">{business.addressEn ?? '—'}</dd>
          </div>

          {business.descriptionEn ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Description
              </dt>
              <dd className="mt-1 text-sm leading-relaxed text-stone-700">
                {business.descriptionEn}
              </dd>
            </div>
          ) : null}
        </dl>
      </section>

      <SubscriptionManager
        businessId={business.id}
        businessStatus={business.status}
        subscription={business.subscription}
        suspensionReason={business.suspensionReason}
      />

      <section className="rounded-xl border border-stone-200 bg-white">
        <div className="flex items-center gap-2 border-b border-stone-200 px-6 py-4">
          <UserCheck className="size-4 text-stone-500" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-stone-900">Assigned Owner Account</h2>
        </div>

        {business.owners.length === 0 ? (
          <p className="px-6 py-5 text-sm text-stone-600">
            No owner membership is currently assigned to this business.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {business.owners.map((owner) => (
              <li
                key={owner.id}
                className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-stone-900">{owner.name}</p>
                  <p className="text-xs text-stone-600">{owner.email}</p>
                </div>
                <span className="font-mono text-xs font-medium uppercase tracking-wider text-stone-500">
                  OWNER
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
