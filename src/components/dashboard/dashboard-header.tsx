import Link from 'next/link';
import { Building2, ChevronRight, KeyRound } from 'lucide-react';
import { LogoutButton } from '@/components/auth/logout-button';

interface DashboardHeaderProps {
  businessName: string;
  businessSlug: string;
  role: string;
  userName: string;
  userEmail: string;
  hasMultipleBusinesses: boolean;
}

export function DashboardHeader({
  businessName,
  businessSlug,
  role,
  userName,
  userEmail,
  hasMultipleBusinesses,
}: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-stone-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-xl bg-stone-900 text-white">
          <Building2 className="size-4" />
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold tracking-tight text-stone-900 sm:text-base">
              {businessName}
            </h1>
            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 uppercase tracking-wide border border-stone-200">
              {role}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <span>Slug: <code className="font-mono text-stone-700">/m/{businessSlug}</code></span>
            {hasMultipleBusinesses && (
              <>
                <span>•</span>
                <Link
                  href="/dashboard"
                  className="font-medium text-amber-700 hover:underline inline-flex items-center gap-0.5"
                >
                  Switch Business <ChevronRight className="size-3" />
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden text-right sm:block">
          <p className="text-xs font-medium text-stone-900">{userName}</p>
          <p className="text-[11px] text-stone-500">{userEmail}</p>
        </div>
        <Link
          href="/account/security"
          aria-label="Account security"
          title="Account security"
          className="inline-flex size-10 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
        >
          <KeyRound className="size-4" aria-hidden="true" />
        </Link>
        <LogoutButton />
      </div>
    </header>
  );
}
