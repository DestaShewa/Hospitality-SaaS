import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/modules/auth/session';
import { AcceptInvitation } from '@/components/staff/accept-invitation';

export const metadata: Metadata = {
  title: 'Accept Invitation | Hospitality SaaS',
};

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const session = await getCurrentSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-12">
      <AcceptInvitation token={token} />
    </main>
  );
}
