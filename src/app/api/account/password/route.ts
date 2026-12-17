import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { readLimitedJsonBody, RequestBodyTooLargeError } from '@/lib/read-limited-json';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { getCurrentSession } from '@/modules/auth/session';
import { changePasswordSchema } from '@/modules/auth/password-schemas';
import { getAuth } from '@/modules/auth/auth';

export const dynamic = 'force-dynamic';

const MAX_REQUEST_BYTES = 2048;

export async function POST(request: Request) {
  const authEnv = getAuthEnv();
  try {
    assertSameOriginRequest(request, authEnv.trustedOrigins);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json(
        { error: { code: 'UNTRUSTED_ORIGIN', message: 'Request origin is not allowed.' } },
        { status: 403 }
      );
    }
    throw error;
  }

  const session = await getCurrentSession(request.headers);
  if (!session) {
    return NextResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Sign in before changing your password.' } },
      { status: 401 }
    );
  }

  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return NextResponse.json(
      { error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Send password changes as JSON.' } },
      { status: 415 }
    );
  }

  let body: unknown;
  try {
    body = await readLimitedJsonBody(request, MAX_REQUEST_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(
        { error: { code: 'REQUEST_TOO_LARGE', message: 'Password change request is too large.' } },
        { status: 413 }
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: { code: 'INVALID_JSON', message: 'Request is not valid JSON.' } },
        { status: 400 }
      );
    }
    console.error('Failed to read account password request.', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: { code: 'REQUEST_UNAVAILABLE', message: 'Unable to process this request.' } },
      { status: 500 }
    );
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_PASSWORD',
          message: parsed.error.issues[0]?.message ?? 'Check your password fields and try again.',
        },
      },
      { status: 400 }
    );
  }

  try {
    const authHeaders = new Headers(request.headers);
    authHeaders.delete('content-length');
    authHeaders.delete('content-encoding');
    authHeaders.set('content-type', 'application/json');
    const authRequest = new Request(
      new URL('/api/auth/change-password', authEnv.authBaseUrl),
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          currentPassword: parsed.data.currentPassword,
          newPassword: parsed.data.newPassword,
          revokeOtherSessions: true,
        }),
      }
    );
    const authResponse = await getAuth().handler(authRequest);

    if (!authResponse.ok) {
      if (authResponse.status === 401) {
        return NextResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Sign in before changing your password.' } },
          { status: 401 }
        );
      }
      if (authResponse.status < 500) {
        return NextResponse.json(
          {
            error: {
              code: 'PASSWORD_CHANGE_REJECTED',
              message: 'The current password was not accepted. Check it and try again.',
            },
          },
          { status: 400 }
        );
      }
      throw new Error('Authentication service rejected the password change.');
    }

    const response = NextResponse.json({ data: { changed: true, otherSessionsRevoked: true } });
    const sessionCookie = authResponse.headers.get('set-cookie');
    if (sessionCookie) {
      response.headers.append('set-cookie', sessionCookie);
    }
    return response;
  } catch (error) {
    console.error('Failed to change account password.', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: { code: 'PASSWORD_CHANGE_UNAVAILABLE', message: 'Unable to change your password right now.' } },
      { status: 500 }
    );
  }
}
