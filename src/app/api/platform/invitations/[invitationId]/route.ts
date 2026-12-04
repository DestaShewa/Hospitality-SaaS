import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { getPrismaClient } from '@/lib/db/prisma';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { isUuid } from '@/modules/admin/schemas';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';
import {
  StaffConflictError,
  StaffForbiddenError,
  StaffNotFoundError,
  revokeBusinessInvitation,
} from '@/modules/staff/staff-service';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ invitationId: string }> }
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

  try {
    const { invitationId } = await params;
    if (!isUuid(invitationId)) {
      return NextResponse.json({ error: 'Invitation not found.' }, { status: 404 });
    }
    const invitation = await getPrismaClient().invitation.findUnique({
      where: { id: invitationId },
      select: { businessId: true, email: true },
    });
    if (!invitation) {
      return NextResponse.json({ error: 'Invitation not found.' }, { status: 404 });
    }
    const platformAdmin = await getPrismaClient().user.findFirst({
      where: {
        email: { equals: invitation.email, mode: 'insensitive' },
        isPlatformAdmin: true,
      },
      select: { id: true },
    });
    if (platformAdmin) {
      return NextResponse.json({ error: 'Invitation not found.' }, { status: 404 });
    }
    await revokeBusinessInvitation(
      invitation.businessId,
      invitationId,
      authResult.session.user.id,
      'PLATFORM_ADMIN'
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof StaffForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof StaffNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof StaffConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to revoke platform invitation.', error);
    return NextResponse.json({ error: 'Unable to revoke invitation.' }, { status: 500 });
  }
}
