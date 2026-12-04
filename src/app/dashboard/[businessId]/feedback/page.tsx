import type { Metadata } from 'next';
import { MessageSquareText } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { getBusinessFeedbackOverview } from '@/modules/feedback/management-service';
import { FeedbackManager } from '@/components/dashboard/feedback-manager';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Customer Feedback | Hospitality SaaS',
};

interface FeedbackPlaceholderPageProps {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ status?: string; page?: string }>;
}

export default async function FeedbackPlaceholderPage({
  params,
  searchParams,
}: FeedbackPlaceholderPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business, role } = await requireBusinessContext(businessId, user.id);
  const query = await searchParams;
  const filter =
    query.status === 'OPEN' ||
    query.status === 'IN_PROGRESS' ||
    query.status === 'RESOLVED'
      ? query.status
      : 'ALL';
  const page = Number.parseInt(query.page ?? '1', 10);
  const data = await getBusinessFeedbackOverview(businessId, filter, page);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
          <MessageSquareText className="size-4" />
          <span>Slice 10 — Feedback Management</span>
        </div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
          Customer Feedback Management
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Review anonymous diner feedback and ratings for {business.nameEn}.
        </p>
      </div>
      <FeedbackManager
        businessId={businessId}
        feedback={data.feedback.map((item) => ({
          ...item,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        }))}
        userRole={role}
        summary={data.summary}
        filter={filter}
        page={data.pagination.page}
        totalPages={data.pagination.totalPages}
      />
    </div>
  );
}
