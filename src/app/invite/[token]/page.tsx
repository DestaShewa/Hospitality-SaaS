import type { Metadata } from 'next';
import { getCurrentSession } from '@/modules/auth/session';
import { AcceptInvitation } from '@/components/staff/accept-invitation';
import { RegisterInvitedUser } from '@/components/staff/register-invited-user';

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

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-12">
      {session ? (
        <AcceptInvitation token={token} />
      ) : (
        <RegisterInvitedUser token={token} />
      )}
    </main>
  );
}
