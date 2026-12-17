import type { Metadata } from 'next';
import { Users } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { listBusinessStaff } from '@/modules/staff/staff-service';
import { StaffManager } from '@/components/staff/staff-manager';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Staff Management | Hospitality SaaS',
};

export default async function StaffPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business, role } = await requireBusinessContext(businessId, user.id);
  if (role !== 'OWNER') {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-semibold">Staff Management</h2>
        <p className="text-sm text-stone-600">
          Only the business owner can create and manage team accounts.
        </p>
      </div>
    );
  }
  const data = await listBusinessStaff(businessId, role);

  return (
    <div className="space-y-6 pb-16">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-700">
          <Users className="size-4" />
          <span>Slice 11 — Staff &amp; Invitations</span>
        </div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
          Staff Management
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Create and manage manager and staff accounts for {business.nameEn}.
        </p>
      </div>

      <StaffManager
        businessId={businessId}
        userRole={role}
        memberships={data.memberships.map((membership) => ({
          id: membership.id,
          role: membership.role,
          displayName: membership.displayName,
          createdAt: membership.createdAt.toISOString(),
          user: membership.user,
        }))}
      />
    </div>
  );
}
