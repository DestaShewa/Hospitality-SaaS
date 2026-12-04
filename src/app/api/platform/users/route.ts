import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { platformUserInvitationSchema } from '@/modules/admin/user-management-schemas';
import { getPlatformUserManagementData } from '@/modules/admin/user-management-service';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';
import {
  StaffConflictError,
  StaffForbiddenError,
  StaffNotFoundError,
  createBusinessInvitation,
} from '@/modules/staff/staff-service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const authResult = await requirePlatformAdminApi(request.headers);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  try {
    return NextResponse.json(await getPlatformUserManagementData());
  } catch {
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
  const parsed = platformUserInvitationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid user invitation.' },
      { status: 400 }
    );
  }

  try {
    const { businessId, email, role } = parsed.data;
    const { invitation, token } = await createBusinessInvitation(
      businessId,
      authResult.session.user.id,
      'PLATFORM_ADMIN',
      { email, role }
    );
    try {
      revalidatePath('/platform/users');
    } catch {
      // Safe no-op when invoked directly outside the App Router runtime.
    }
    return NextResponse.json({
      success: true,
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt.toISOString(),
      },
      inviteUrl: `/invite/${token}`,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof StaffForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof StaffConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof StaffNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error('Failed to create platform user invitation.', error);
    return NextResponse.json({ error: 'Unable to create user invitation.' }, { status: 500 });
  }
}
