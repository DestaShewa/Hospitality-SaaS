import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/login-form';
import { safeRedirectPath } from '@/modules/auth/schemas';
import { getCurrentSession } from '@/modules/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in | Hospitality SaaS',
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const resolvedSearchParams = await searchParams;
  const rawNext =
    typeof resolvedSearchParams.next === 'string' ? resolvedSearchParams.next : undefined;
  const redirectTo = safeRedirectPath(rawNext, '/dashboard');

  const session = await getCurrentSession();
  if (session) {
    redirect(redirectTo);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <LoginForm redirectTo={redirectTo} />
    </main>
  );
}
