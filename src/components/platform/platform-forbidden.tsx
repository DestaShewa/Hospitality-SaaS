import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { LogoutButton } from '@/components/auth/logout-button';

interface PlatformForbiddenProps {
  userEmail: string;
}

export function PlatformForbidden({ userEmail }: PlatformForbiddenProps) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-4 py-12 sm:px-6">
      <section className="rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-destructive">
          <ShieldAlert className="size-4" aria-hidden="true" />
          <span>403 · Access Restricted</span>
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          Platform administrator access required
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Your account (<span className="font-medium text-foreground">{userEmail}</span>) is signed
          in, but does not have platform administrator permissions for tenant onboarding.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Return to Workspace</span>
          </Link>
          <LogoutButton />
        </div>
      </section>
    </main>
  );
}
