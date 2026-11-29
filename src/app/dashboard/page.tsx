import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Building2, Shield, ChevronRight } from 'lucide-react';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { getAccessibleBusinessesForUser } from '@/modules/tenancy/tenancy';
import { LogoutButton } from '@/components/auth/logout-button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Workspace Selection | Hospitality SaaS',
};

type MembershipItem = Awaited<ReturnType<typeof getAccessibleBusinessesForUser>>[number];

export default async function DashboardRootPage() {
  const { user } = await requireAuthenticatedUser();
  const memberships = await getAccessibleBusinessesForUser(user.id);

  if (memberships.length === 1 && memberships[0]) {
    redirect(`/dashboard/${memberships[0].businessId}`);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-4 py-12 sm:px-6">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">
            Hospitality SaaS Workspaces
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            Select a Business Workspace
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Welcome back, {user.name}. You are assigned to the following restaurant and café workspaces.
          </p>
        </div>
        <LogoutButton />
      </div>

      {memberships.length === 0 ? (
        <Card className="border border-stone-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-stone-100 text-stone-600">
            <Building2 className="size-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-stone-900">No Business Workspace Assigned</h2>
          <p className="mt-2 text-sm text-stone-600 max-w-md mx-auto">
            Your account ({user.email}) is currently not associated with any restaurant or café workspace. Please contact your business owner or platform administrator for an invitation.
          </p>
          {user.isPlatformAdmin && (
            <div className="mt-6">
              <p className="text-xs text-amber-700 font-medium mb-2">Platform Administrator Access</p>
              <Link
                href="/platform"
                className="inline-flex items-center justify-center rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
              >
                Go to Platform Administration
              </Link>
            </div>
          )}
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {memberships.map((m: MembershipItem) => {
            const ownerMembership = m.business.memberships[0];
            const ownerName = ownerMembership?.user?.name ?? 'Admin';
            return (
              <Card
                key={m.id}
                className="border border-stone-200 bg-white shadow-sm transition hover:border-stone-300 hover:shadow"
              >
                <CardHeader className="space-y-1 pb-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center rounded-md bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-800 uppercase">
                      {m.role}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                        m.business.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : m.business.status === 'SUSPENDED'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {m.business.status}
                    </span>
                  </div>
                  <CardTitle className="text-xl font-semibold text-stone-900">
                    {m.business.nameEn}
                  </CardTitle>
                  {m.business.nameAm && (
                    <p className="text-sm font-normal text-stone-500" lang="am">
                      {m.business.nameAm}
                    </p>
                  )}
                </CardHeader>
                <CardContent className="space-y-4 pt-0">
                  <div className="space-y-1 text-xs text-stone-500">
                    <p>
                      Slug: <code className="font-mono text-stone-700">/m/{m.business.slug}</code>
                    </p>
                    <p>Owner: {ownerName}</p>
                  </div>
                  <Link
                    href={`/dashboard/${m.businessId}`}
                    className="inline-flex w-full items-center justify-center rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800 transition"
                  >
                    <span>Open Workspace</span>
                    <ChevronRight className="size-4 ml-1" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {user.isPlatformAdmin && memberships.length > 0 && (
        <div className="mt-8 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <div className="flex items-center gap-3">
            <Shield className="size-5 text-amber-700" />
            <div>
              <p className="text-sm font-medium text-stone-900">Platform Administrator Controls</p>
              <p className="text-xs text-stone-600">You hold platform-level management privileges.</p>
            </div>
          </div>
          <Link
            href="/platform"
            className="inline-flex items-center justify-center rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-900 hover:bg-amber-50"
          >
            Platform Admin
          </Link>
        </div>
      )}
    </main>
  );
}
