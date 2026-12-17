import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import {
  PlatformUserNotFoundError,
  restorePlatformUser,
} from '@/modules/admin/user-management-service';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';

interface PlatformUserRestoreRouteProps {
  params: Promise<{ userId: string }>;
}

export async function POST(request: Request, { params }: PlatformUserRestoreRouteProps) {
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
    const user = await restorePlatformUser(userId, authResult.session.user.id);
    revalidatePath('/platform/users');
    return NextResponse.json({ success: true, user });
  } catch (error) {
    if (error instanceof PlatformUserNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error('Failed to restore platform user.', error);
    return NextResponse.json({ error: 'Unable to restore user account.' }, { status: 500 });
  }
}
