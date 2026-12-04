import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { LogoutButton } from '@/components/auth/logout-button';
import { PlatformForbidden } from '@/components/platform/platform-forbidden';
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
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/platform"
              className="flex items-center gap-2 text-sm font-semibold tracking-tight text-stone-900"
            >
              <ShieldCheck className="size-4 text-amber-700" aria-hidden="true" />
              <span>Hospitality SaaS · Platform Admin</span>
            </Link>

            <nav aria-label="Platform Admin Navigation" className="hidden items-center gap-4 sm:flex">
              <Link
                href="/platform"
                className="text-sm font-medium text-stone-600 transition hover:text-stone-900"
              >
                Businesses
              </Link>
              <Link
                href="/platform/businesses/new"
                className="text-sm font-medium text-stone-600 transition hover:text-stone-900"
              >
                New Business
              </Link>
              <Link
                href="/platform/users"
                className="text-sm font-medium text-stone-600 transition hover:text-stone-900"
              >
                Users
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden text-xs text-stone-500 sm:inline">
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
