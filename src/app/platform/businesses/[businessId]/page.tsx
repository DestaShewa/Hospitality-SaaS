import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, ChevronRight, UserCheck } from 'lucide-react';
import { PlatformForbidden } from '@/components/platform/platform-forbidden';
import { BusinessStatusIndicator } from '@/components/platform/status-indicator';
import { getPlatformAdminContext } from '@/modules/admin/authz';
import { getPlatformBusinessDetail } from '@/modules/admin/service';
import { SubscriptionManager } from '@/components/platform/subscription-manager';
import { PlatformBusinessBrandingForm } from '@/components/platform/platform-business-branding-form';
import { formatPlatformDateTime } from '@/lib/platform-date-format';

export const dynamic = 'force-dynamic';

interface BusinessDetailsPageProps {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ created?: string | string[] }>;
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
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link href="/platform" className="hover:text-foreground">
            Businesses
          </Link>
          <ChevronRight className="size-3.5" aria-hidden="true" />
          <span className="font-medium text-foreground">{business.nameEn}</span>
        </nav>

        <Link
          href="/platform"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Businesses</span>
        </Link>
      </div>

      {justCreated ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-800 dark:text-emerald-300" aria-hidden="true" />
          <div>
            <p className="font-medium">Business onboarded and owner assigned.</p>
            <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
              The tenant workspace and owner membership have been persisted atomically.
            </p>
          </div>
        </div>
      ) : null}

      <section className="rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {business.nameEn}
            </h1>
            {business.nameAm ? (
              <p className="mt-1 text-sm text-muted-foreground" lang="am">
                {business.nameAm}
              </p>
            ) : null}
          </div>

          <BusinessStatusIndicator status={business.status} />
        </div>

        <dl className="grid gap-5 px-6 py-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              URL Slug
            </dt>
            <dd className="mt-1 font-mono text-sm text-foreground">/{business.slug}</dd>
          </div>

          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Business Category
            </dt>
            <dd className="mt-1 text-sm text-foreground">{business.businessType}</dd>
          </div>

          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Hospitality Type
            </dt>
            <dd className="mt-1 text-sm text-foreground">{business.hospitalityType}</dd>
          </div>

          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Default Language
            </dt>
            <dd className="mt-1 text-sm text-foreground">
              {business.defaultLocale === 'AM' ? 'Amharic (AM)' : 'English (EN)'}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Created At
            </dt>
            <dd className="mt-1 font-mono text-sm tabular-nums text-foreground">
              {formatPlatformDateTime(business.createdAt)}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Phone</dt>
            <dd className="mt-1 text-sm text-foreground">{business.phone ?? '—'}</dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Location / Address
            </dt>
            <dd className="mt-1 text-sm text-foreground">{business.addressEn ?? '—'}</dd>
          </div>

          {business.descriptionEn ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Description
              </dt>
              <dd className="mt-1 text-sm leading-relaxed text-foreground">
                {business.descriptionEn}
              </dd>
            </div>
          ) : null}
        </dl>
      </section>

      <PlatformBusinessBrandingForm
        business={{
          id: business.id,
          businessType: business.businessType,
          logoUrl: business.logoUrl,
          slogan: business.slogan,
          brandPrimaryColor: business.brandPrimaryColor,
          brandSecondaryColor: business.brandSecondaryColor,
          brandAccentColor: business.brandAccentColor,
          brandFont: business.brandFont,
        }}
      />

      <SubscriptionManager
        businessId={business.id}
        businessStatus={business.status}
        subscription={business.subscription}
        suspensionReason={business.suspensionReason}
      />

      <section className="rounded-xl border border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border px-6 py-4">
          <UserCheck className="size-4 text-muted-foreground" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">Assigned Owner Account</h2>
        </div>

        {business.owners.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted-foreground">
            No owner membership is currently assigned to this business.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {business.owners.map((owner) => (
              <li
                key={owner.id}
                className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{owner.name}</p>
                  <p className="text-xs text-muted-foreground">{owner.email}</p>
                </div>
                <span className="font-mono text-xs font-medium uppercase tracking-wider text-muted-foreground">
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
