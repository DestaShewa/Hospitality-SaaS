import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { addPlatformUserMembershipSchema } from '@/modules/admin/user-management-schemas';
import {
  addPlatformUserMembership,
  PlatformUserConflictError,
  PlatformUserNotFoundError,
} from '@/modules/admin/user-management-service';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';

interface PlatformUserMembershipsRouteProps {
  params: Promise<{ userId: string }>;
}

export async function POST(
  request: Request,
  { params }: PlatformUserMembershipsRouteProps
) {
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
  const parsed = addPlatformUserMembershipSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid business membership.' },
      { status: 400 }
    );
  }

  try {
    const { userId } = await params;
    const membership = await addPlatformUserMembership(
      userId,
      authResult.session.user.id,
      parsed.data.businessId,
      parsed.data.role
    );
    revalidatePath('/platform/users');
    return NextResponse.json({ success: true, membership }, { status: 201 });
  } catch (error) {
    if (error instanceof PlatformUserNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof PlatformUserConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to add platform user membership.', error);
    return NextResponse.json({ error: 'Unable to add business membership.' }, { status: 500 });
  }
}
