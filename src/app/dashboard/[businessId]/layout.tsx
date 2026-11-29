import type { ReactNode } from 'react';
import { DashboardHeader } from '@/components/dashboard/dashboard-header';
import { DashboardNav } from '@/components/dashboard/dashboard-nav';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import {
  getAccessibleBusinessesForUser,
  requireBusinessContext,
} from '@/modules/tenancy/tenancy';

export const dynamic = 'force-dynamic';

interface BusinessWorkspaceLayoutProps {
  children: ReactNode;
  params: Promise<{ businessId: string }>;
}

export default async function BusinessWorkspaceLayout({
  children,
  params,
}: BusinessWorkspaceLayoutProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;
  const { business, role } = await requireBusinessContext(businessId, user.id);
  const userMemberships = await getAccessibleBusinessesForUser(user.id);

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <DashboardHeader
        businessName={business.nameEn}
        businessSlug={business.slug}
        role={role}
        userName={user.name}
        userEmail={user.email}
        hasMultipleBusinesses={userMemberships.length > 1}
      />

      <div className="flex">
        {/* Desktop Sidebar */}
        <aside className="hidden md:fixed md:inset-y-16 md:flex md:w-64 md:flex-col md:border-r md:border-stone-200 md:bg-white">
          <div className="flex-1 overflow-y-auto">
            <DashboardNav businessId={businessId} businessSlug={business.slug} />
          </div>
        </aside>

        {/* Main Workspace Content Area */}
        <main className="flex-1 md:pl-64">
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
