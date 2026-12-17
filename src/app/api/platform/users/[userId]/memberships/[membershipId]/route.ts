import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { getPrismaClient } from '@/lib/db/prisma';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { isUuid } from '@/modules/admin/schemas';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';
import { changeMembershipRoleSchema } from '@/modules/staff/staff-schemas';
import {
  StaffConflictError,
  StaffForbiddenError,
  StaffNotFoundError,
  changeBusinessMembershipRole,
  removeBusinessMembership,
} from '@/modules/staff/staff-service';

interface PlatformMembershipRouteProps {
  params: Promise<{ userId: string; membershipId: string }>;
}

export async function PATCH(request: Request, { params }: PlatformMembershipRouteProps) {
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
  const parsed = changeMembershipRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid membership role.' }, { status: 400 });
  }

  try {
    const { userId, membershipId } = await params;
    if (!isUuid(userId) || !isUuid(membershipId)) {
      return NextResponse.json({ error: 'Membership not found.' }, { status: 404 });
    }
    const membership = await getPrismaClient().businessMembership.findFirst({
      where: { id: membershipId, userId, user: { isPlatformAdmin: false, deletedAt: null } },
      select: { businessId: true },
    });
    if (!membership) return NextResponse.json({ error: 'Membership not found.' }, { status: 404 });

    const updated = await changeBusinessMembershipRole(
      membership.businessId,
      membershipId,
      authResult.session.user.id,
      'PLATFORM_ADMIN',
      parsed.data.role
    );
    return NextResponse.json({
      success: true,
      membership: { id: updated.id, role: updated.role },
    });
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
    console.error('Failed to update platform user membership.', error);
    return NextResponse.json({ error: 'Unable to update membership.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: PlatformMembershipRouteProps) {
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
    const { userId, membershipId } = await params;
    if (!isUuid(userId) || !isUuid(membershipId)) {
      return NextResponse.json({ error: 'Membership not found.' }, { status: 404 });
    }
    const membership = await getPrismaClient().businessMembership.findFirst({
      where: { id: membershipId, userId, user: { isPlatformAdmin: false, deletedAt: null } },
      select: { businessId: true },
    });
    if (!membership) return NextResponse.json({ error: 'Membership not found.' }, { status: 404 });

    await removeBusinessMembership(
      membership.businessId,
      membershipId,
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
    console.error('Failed to remove platform user membership.', error);
    return NextResponse.json({ error: 'Unable to remove membership.' }, { status: 500 });
  }
}
