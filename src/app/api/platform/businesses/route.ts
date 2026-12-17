import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import {
  createBusinessWithOwner,
  getPlatformOverviewData,
  PlatformConflictError,
  PlatformValidationError,
} from '@/modules/admin/service';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const authResult = await requirePlatformAdminApi(request.headers);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  try {
    const overview = await getPlatformOverviewData();
    return NextResponse.json(overview, { status: 200 });
  } catch (error) {
    console.error('Failed to load platform businesses.', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: 'Unable to load platform businesses right now.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const env = getAuthEnv();
    assertSameOriginRequest(request, env.trustedOrigins);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const authResult = await requirePlatformAdminApi(request.headers);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request payload.' },
      { status: 400 }
    );
  }

  try {
    const result = await createBusinessWithOwner(body, {
      creatorUserId: authResult.session.user.id,
    });

    try {
      revalidatePath('/platform');
    } catch {
      // Safe no-op when invoked directly outside Next.js App Router runtime (e.g. unit tests)
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof PlatformValidationError) {
      return NextResponse.json(
        {
          error: error.message,
          fieldErrors: error.fieldErrors,
        },
        { status: 400 }
      );
    }

    if (error instanceof PlatformConflictError) {
      return NextResponse.json(
        {
          error: error.message,
          field: error.field,
          fieldErrors: error.field ? { [error.field]: error.message } : undefined,
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: 'Unable to onboard business right now. Please try again.' },
      { status: 500 }
    );
  }
}
