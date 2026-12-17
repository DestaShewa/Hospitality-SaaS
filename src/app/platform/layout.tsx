import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { LogoutButton } from '@/components/auth/logout-button';
import { PlatformForbidden } from '@/components/platform/platform-forbidden';
import { PlatformNavigation } from '@/components/platform/platform-navigation';
import { getPlatformAdminContext } from '@/modules/admin/authz';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Platform Admin | Hospitality SaaS',
};

export default async function PlatformAdminLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const context = await getPlatformAdminContext({ nextPath: '/platform' });

  if (!context.authorized) {
    return <PlatformForbidden userEmail={context.session.user.email} />;
  }

  return (
    <div className="platform-admin min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
            <Link
              href="/platform"
              className="flex min-h-10 items-center gap-2 text-sm font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <ShieldCheck className="size-4 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Hospitality SaaS · Platform Admin</span>
            </Link>

            <PlatformNavigation />
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {context.session.user.email}
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
