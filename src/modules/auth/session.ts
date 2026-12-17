import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getPrismaClient } from '@/lib/db/prisma';
import { getAuth } from './auth';
import {
  hasSessionCookieHeader,
  toSafeAuthenticatedSession,
  type AuthenticatedSession,
  type RawAuthSessionResult,
} from './schemas';

export async function getCurrentSession(
  providedHeaders?: Headers
): Promise<AuthenticatedSession | null> {
  const requestHeaders = providedHeaders ?? (await headers());
  if (!hasSessionCookieHeader(requestHeaders.get('cookie'))) {
    return null;
  }

  const auth = getAuth();
  const rawSession = await auth.api.getSession({
    headers: requestHeaders,
  });

  const session = toSafeAuthenticatedSession(rawSession as RawAuthSessionResult | null);
  if (!session) {
    return null;
  }

  const user = await getPrismaClient().user.findUnique({
    where: { id: session.user.id },
    select: { disabledAt: true, deletedAt: true },
  });
  if (!user || user.disabledAt || user.deletedAt) {
    return null;
  }

  return session;
}

export async function requireAuthenticatedUser(
  providedHeaders?: Headers
): Promise<AuthenticatedSession> {
  const session = await getCurrentSession(providedHeaders);
  if (!session) {
    redirect('/login');
  }

  return session;
}

export async function signOutCurrentSession(providedHeaders?: Headers): Promise<void> {
  const requestHeaders = providedHeaders ?? (await headers());
  const auth = getAuth();
  await auth.api.signOut({
    headers: requestHeaders,
  });
}

export async function revokeAllUserSessions(userId: string): Promise<number> {
  const prisma = getPrismaClient();
  const result = await prisma.session.deleteMany({
    where: { userId },
  });

  return result.count;
}
