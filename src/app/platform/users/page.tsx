import type { Metadata } from 'next';
import { PlatformForbidden } from '@/components/platform/platform-forbidden';
import { PlatformUserManagement } from '@/components/platform/platform-user-management';
import { getPlatformAdminContext } from '@/modules/admin/authz';
import { getPlatformUserManagementData } from '@/modules/admin/user-management-service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'User Management | Platform Admin',
};

export default async function PlatformUsersPage() {
  const context = await getPlatformAdminContext({ nextPath: '/platform/users' });
  if (!context.authorized) {
    return <PlatformForbidden userEmail={context.session.user.email} />;
  }

  const data = await getPlatformUserManagementData();
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
          Platform Operations
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
          User Management
        </h1>
      </header>
      <PlatformUserManagement
        users={data.users.map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          emailVerified: user.emailVerified,
          disabledAt: user.disabledAt?.toISOString() ?? null,
          createdAt: user.createdAt.toISOString(),
          createdBy: user.createdBy,
          memberships: user.memberships,
        }))}
        businesses={data.businesses}
        invitations={data.invitations.map((invitation) => ({
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          status: invitation.status,
          expiresAt: invitation.expiresAt.toISOString(),
          business: invitation.business,
        }))}
      />
    </div>
  );
}
