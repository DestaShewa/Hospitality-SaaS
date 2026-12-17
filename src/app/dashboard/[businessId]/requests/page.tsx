import type { Metadata } from 'next';
import { ConciergeBell } from 'lucide-react';
import { GuestRequestManager } from '@/components/dashboard/guest-request-manager';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { getBusinessGuestRequests, type GuestRequestStatusFilter } from '@/modules/guest-requests/management-service';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Guest Requests | Hospitality SaaS',
};

const requestStatuses: GuestRequestStatusFilter[] = [
  'ALL',
  'NEW',
  'ACKNOWLEDGED',
  'COMPLETED',
  'CANCELLED',
];

export default async function GuestRequestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business } = await requireBusinessContext(businessId, user.id);
  const query = await searchParams;
  const status = requestStatuses.includes(query.status as GuestRequestStatusFilter)
    ? (query.status as GuestRequestStatusFilter)
    : 'ALL';
  const page = Number.parseInt(query.page ?? '1', 10);
  const data = await getBusinessGuestRequests(businessId, status, page);

  return (
    <div className="space-y-6">
      <header>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
          <ConciergeBell className="size-4" aria-hidden="true" />
          <span>Guest operations</span>
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">Guest requests</h1>
        <p className="mt-1 text-sm text-stone-600">
          Review order and assistance requests submitted for {business.nameEn}&apos;s menus.
        </p>
      </header>
      <GuestRequestManager
        businessId={businessId}
        timeZone={business.timeZone}
        requests={data.requests.map((request) => ({
          ...request,
          totalAmount: request.totalAmount?.toString() ?? null,
          createdAt: request.createdAt.toISOString(),
          updatedAt: request.updatedAt.toISOString(),
          items: request.items.map((item) => ({
            ...item,
            unitPrice: item.unitPrice.toString(),
            lineTotal: item.lineTotal.toString(),
          })),
        }))}
        summary={data.summary}
        filter={status}
        page={data.pagination.page}
        totalPages={data.pagination.totalPages}
      />
    </div>
  );
}
