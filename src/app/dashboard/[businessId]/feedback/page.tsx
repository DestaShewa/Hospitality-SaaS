import type { Metadata } from 'next';
import { MessageSquareText } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Customer Feedback | Hospitality SaaS',
};

interface FeedbackPlaceholderPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function FeedbackPlaceholderPage({ params }: FeedbackPlaceholderPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business } = await requireBusinessContext(businessId, user.id);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">Slices 09 &amp; 10</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
          Customer Feedback Management
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Review anonymous diner feedback and ratings for {business.nameEn}.
        </p>
      </div>

      <Card className="border border-stone-200 bg-white shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-stone-100 text-stone-900">
              <MessageSquareText className="size-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-stone-900">Coming in Slices 09–10</CardTitle>
              <CardDescription className="text-sm text-stone-600">
                Anonymous 1–5 star ratings, feedback comments, and triage statuses (New, Reviewed, Resolved, Archived).
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-2 text-sm text-stone-600">
          <p>
            Diners submit feedback securely without creating accounts, protected by rate limiting and server validation.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
