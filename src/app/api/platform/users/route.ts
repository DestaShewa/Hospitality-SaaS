import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { createPlatformUserSchema } from '@/modules/admin/user-management-schemas';
import {
  createPlatformUser,
  getPlatformUserManagementData,
  PlatformUserConflictError,
  PlatformUserNotFoundError,
} from '@/modules/admin/user-management-service';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const authResult = await requirePlatformAdminApi(request.headers);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  try {
    return NextResponse.json(await getPlatformUserManagementData());
  } catch (error) {
    console.error('Failed to load platform user accounts.', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json({ error: 'Unable to load user accounts.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    assertSameOriginRequest(request, getAuthEnv().trustedOrigins);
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
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }
  const parsed = createPlatformUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid user account.' },
      { status: 400 }
    );
  }

  try {
    const user = await createPlatformUser(
      parsed.data,
      authResult.session.user.id,
    );
    revalidatePath('/platform/users');
    return NextResponse.json({ success: true, user }, { status: 201 });
  } catch (error) {
    if (error instanceof PlatformUserConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof PlatformUserNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error('Failed to create platform user.', error);
    return NextResponse.json({ error: 'Unable to create user account.' }, { status: 500 });
  }
}
