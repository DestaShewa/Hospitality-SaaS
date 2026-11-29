import 'server-only';
import { redirect } from 'next/navigation';
import { safeRedirectPath, type AuthenticatedSession } from '@/modules/auth/schemas';
import { getCurrentSession } from '@/modules/auth/session';

export class PlatformAdminForbiddenError extends Error {
  readonly statusCode = 403;

  constructor(message = 'Platform administrator access is required.') {
    super(message);
    this.name = 'PlatformAdminForbiddenError';
  }
}

export type PlatformAdminPageContext =
  | {
      authorized: true;
      session: AuthenticatedSession;
    }
  | {
      authorized: false;
      session: AuthenticatedSession;
    };

export type PlatformAdminApiResult =
  | {
      ok: true;
      session: AuthenticatedSession;
    }
  | {
      ok: false;
      status: 401 | 403;
      error: string;
    };

export async function getPlatformAdminContext(options?: {
  nextPath?: string;
  headers?: Headers;
}): Promise<PlatformAdminPageContext> {
  const session = await getCurrentSession(options?.headers);
  if (!session) {
    const safeNext = safeRedirectPath(options?.nextPath, '/platform');
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }

  if (session.user.isPlatformAdmin !== true) {
    return {
      authorized: false,
      session,
    };
  }

  return {
    authorized: true,
    session,
  };
}

export async function requirePlatformAdmin(options?: {
  nextPath?: string;
  headers?: Headers;
}): Promise<AuthenticatedSession> {
  const context = await getPlatformAdminContext(options);
  if (!context.authorized) {
    throw new PlatformAdminForbiddenError();
  }

  return context.session;
}

export async function requirePlatformAdminApi(
  providedHeaders?: Headers
): Promise<PlatformAdminApiResult> {
  const session = await getCurrentSession(providedHeaders);
  if (!session) {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required.',
    };
  }

  if (session.user.isPlatformAdmin !== true) {
    return {
      ok: false,
      status: 403,
      error: 'Platform administrator access is required.',
    };
  }

  return {
    ok: true,
    session,
  };
}
