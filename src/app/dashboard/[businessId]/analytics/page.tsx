import type { Metadata } from 'next';
import Link from 'next/link';
import { BarChart3 } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import {
  getBusinessAnalytics,
  isAnalyticsPeriod,
  type AnalyticsPeriod,
} from '@/modules/analytics/analytics-service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Analytics | Hospitality SaaS',
};

export default async function AnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business } = await requireBusinessContext(businessId, user.id);
  const query = await searchParams;
  const periodValue = isAnalyticsPeriod(query.period) ? query.period : '30';
  const period = Number(periodValue) as AnalyticsPeriod;
  const data = await getBusinessAnalytics(businessId, period);

  const maxVisits = Math.max(1, ...data.dailyVisits.map((day) => day.visits));
  const ratingValues = Object.entries(data.feedback.ratingDistribution);

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
            <BarChart3 className="size-4" />
            <span>Slice 12 — Analytics</span>
          </div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            Business Analytics
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Privacy-conscious reporting for {business.nameEn}.
          </p>
        </div>
        <nav aria-label="Reporting period" className="flex rounded-lg border border-stone-200 bg-white p-1">
          {([7, 30, 90] as const).map((days) => (
            <Link
              key={days}
              href={`/dashboard/${businessId}/analytics?period=${days}`}
              aria-current={period === days ? 'page' : undefined}
              className={`min-h-9 rounded-md px-3 py-2 text-sm font-medium ${
                period === days
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {days} days
            </Link>
          ))}
        </nav>
      </div>

      <p className="text-xs text-stone-500">
        Reporting period: {new Date(data.start).toLocaleDateString()} – {new Date(data.end).toLocaleDateString()}
      </p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Menu visits', data.menuVisits],
          ['Feedback', data.feedback.total],
          ['Average rating', data.feedback.averageRating === null ? '—' : data.feedback.averageRating.toFixed(2)],
          ['Open feedback', data.feedback.currentStatus.OPEN],
        ].map(([label, value]) => (
          <Card key={String(label)} className="border-stone-200 bg-white">
            <CardContent className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{label}</p>
              <p className="mt-2 text-2xl font-semibold text-stone-900">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-stone-200 bg-white">
        <CardHeader>
          <CardTitle>Menu visits</CardTitle>
          <CardDescription>Daily public menu page visits over the selected period.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.menuVisits === 0 ? (
            <div className="rounded-lg border border-dashed border-stone-300 py-10 text-center text-sm text-stone-500">
              No menu visits in this period.
            </div>
          ) : (
            <div
              className="flex h-52 items-end gap-1 overflow-hidden"
              role="img"
              aria-label={`Menu visits chart for the last ${period} days`}
            >
              {data.dailyVisits.map((day) => (
                <div key={day.date} className="flex h-full min-w-1 flex-1 items-end justify-center">
                  <div
                    title={`${day.date}: ${day.visits} visits`}
                    className="w-full min-w-1 rounded-t bg-[#183d32]"
                    style={{ height: `${Math.max(day.visits === 0 ? 2 : 8, (day.visits / maxVisits) * 100)}%` }}
                  />
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-stone-500">
            Daily totals include dates with zero visits. No unique visitors or identities are measured.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-stone-200 bg-white">
          <CardHeader>
            <CardTitle>Feedback this period</CardTitle>
            <CardDescription>Submission status counts for the reporting range.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              ['Open', data.feedback.periodStatus.OPEN],
              ['In progress', data.feedback.periodStatus.IN_PROGRESS],
              ['Resolved', data.feedback.periodStatus.RESOLVED],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex items-center justify-between border-b border-stone-100 py-2 text-sm">
                <span className="text-stone-600">{label}</span>
                <strong className="text-stone-900">{value}</strong>
              </div>
            ))}
            <Link
              href={`/dashboard/${businessId}/feedback`}
              className="mt-3 inline-flex min-h-10 items-center rounded-lg border border-stone-300 px-3 text-sm font-medium text-stone-700"
            >
              Open feedback management
            </Link>
          </CardContent>
        </Card>

        <Card className="border-stone-200 bg-white">
          <CardHeader>
            <CardTitle>Rating distribution</CardTitle>
            <CardDescription>Rated feedback only, within the reporting range.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {ratingValues.map(([rating, value]) => (
              <div key={rating} className="grid grid-cols-[44px_1fr_30px] items-center gap-3 text-sm">
                <span className="text-stone-600">{rating} star</span>
                <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-amber-500"
                    style={{
                      width: `${data.feedback.total === 0 ? 0 : (value / data.feedback.total) * 100}%`,
                    }}
                  />
                </div>
                <strong className="text-right text-stone-900">{value}</strong>
              </div>
            ))}
            {ratingValues.every(([, value]) => value === 0) && (
              <p className="text-sm text-stone-500">No rated feedback in this period.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-stone-200 bg-white">
        <CardHeader>
          <CardTitle>Current feedback status</CardTitle>
          <CardDescription>Not limited to the selected reporting period.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          {[
            ['Open', data.feedback.currentStatus.OPEN],
            ['In progress', data.feedback.currentStatus.IN_PROGRESS],
            ['Resolved', data.feedback.currentStatus.RESOLVED],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-lg bg-stone-50 p-3 text-center">
              <p className="text-xs text-stone-500">{label}</p>
              <p className="mt-1 text-xl font-semibold text-stone-900">{value}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
