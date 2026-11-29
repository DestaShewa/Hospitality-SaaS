import type { Metadata } from 'next';
import { Users } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Staff Management | Hospitality SaaS',
};

interface StaffPlaceholderPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function StaffPlaceholderPage({ params }: StaffPlaceholderPageProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business } = await requireBusinessContext(businessId, user.id);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">Slice 11</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
          Staff Management &amp; Invitations
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Invite managers and staff members to {business.nameEn}.
        </p>
      </div>

      <Card className="border border-stone-200 bg-white shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-stone-100 text-stone-900">
              <Users className="size-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-stone-900">Coming in Slice 11</CardTitle>
              <CardDescription className="text-sm text-stone-600">
                7-day tokenized staff invitations, role assignments, and last-owner protection.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-2 text-sm text-stone-600">
          <p>
            Owners and managers generate secure invitation links for team members without requiring external email SMTP infrastructure.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
