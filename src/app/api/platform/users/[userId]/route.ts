import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { updatePlatformUserSchema } from '@/modules/admin/user-management-schemas';
import {
  PlatformUserConflictError,
  PlatformUserForbiddenError,
  PlatformUserNotFoundError,
  archivePlatformUser,
  updatePlatformUser,
} from '@/modules/admin/user-management-service';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';

interface PlatformUserRouteProps {
  params: Promise<{ userId: string }>;
}

export async function PATCH(request: Request, { params }: PlatformUserRouteProps) {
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
  const parsed = updatePlatformUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid user update.' },
      { status: 400 }
    );
  }

  try {
    const { userId } = await params;
    const user = await updatePlatformUser(userId, authResult.session.user.id, parsed.data);
    revalidatePath('/platform/users');
    return NextResponse.json({ success: true, user });
  } catch (error) {
    if (error instanceof PlatformUserForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof PlatformUserNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof PlatformUserConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to update platform user.', error);
    return NextResponse.json({ error: 'Unable to update user account.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: PlatformUserRouteProps) {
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

  try {
    const { userId } = await params;
    const user = await archivePlatformUser(userId, authResult.session.user.id);
    revalidatePath('/platform/users');
    return NextResponse.json({ success: true, user });
  } catch (error) {
    if (error instanceof PlatformUserNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof PlatformUserConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to archive platform user.', error);
    return NextResponse.json({ error: 'Unable to archive user account.' }, { status: 500 });
  }
}
