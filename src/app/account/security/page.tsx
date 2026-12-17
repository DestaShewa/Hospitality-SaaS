import type { Metadata } from 'next';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { PasswordChangeForm } from '@/components/auth/password-change-form';
import { requireAuthenticatedUser } from '@/modules/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Account Security | Hospitality SaaS',
};

export default async function AccountSecurityPage() {
  const { user } = await requireAuthenticatedUser();

  return (
    <main className="min-h-screen bg-stone-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard" className="text-sm font-medium text-stone-600 underline underline-offset-4">
          Back to dashboard
        </Link>
        <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-800">
              <KeyRound className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Account security</h1>
              <p className="mt-1 text-sm text-stone-600">
                Signed in as {user.email}. Changing your password signs out your other active sessions.
              </p>
            </div>
          </div>
          <div className="mt-7 border-t border-stone-200 pt-6">
            <h2 className="mb-4 text-base font-semibold text-stone-900">Change password</h2>
            <PasswordChangeForm />
          </div>
        </section>
      </div>
    </main>
  );
}
