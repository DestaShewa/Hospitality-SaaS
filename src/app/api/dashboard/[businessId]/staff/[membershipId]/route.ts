import { NextResponse } from 'next/server';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import {
  changeMembershipRoleSchema,
  updateMembershipSchema,
} from '@/modules/staff/staff-schemas';
import {
  StaffConflictError,
  StaffForbiddenError,
  StaffNotFoundError,
  changeBusinessMembershipRole,
  removeBusinessMembership,
  updateBusinessMembership,
} from '@/modules/staff/staff-service';

interface MembershipRouteProps {
  params: Promise<{ businessId: string; membershipId: string }>;
}

export async function PATCH(request: Request, { params }: MembershipRouteProps) {
  try {
    assertSameOriginRequest(request);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 });
    }
    throw error;
  }
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }
  const parsedDisplayName = updateMembershipSchema.safeParse(body);
  const parsedRole = changeMembershipRoleSchema.safeParse(body);
  if (!parsedDisplayName.success && !parsedRole.success) {
    return NextResponse.json({ error: 'Invalid membership role.' }, { status: 400 });
  }

  try {
    const { businessId, membershipId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);
    if (parsedDisplayName.success) {
      const membership = await updateBusinessMembership(
        businessId,
        membershipId,
        session.user.id,
        role,
        parsedDisplayName.data
      );
      return NextResponse.json({
        success: true,
        membership: {
          id: membership.id,
          role: membership.role,
          displayName: membership.displayName,
        },
      });
    }

    if (!parsedRole.success) {
      return NextResponse.json({ error: 'Invalid membership role.' }, { status: 400 });
    }

    const membership = await changeBusinessMembershipRole(
      businessId,
      membershipId,
      session.user.id,
      role,
      parsedRole.data.role
    );
    return NextResponse.json({
      success: true,
      membership: { id: membership.id, role: membership.role },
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
    console.error('Failed to change membership role.', error);
    return NextResponse.json({ error: 'Unable to change membership.' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: MembershipRouteProps) {
  try {
    assertSameOriginRequest(_request);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 });
    }
    throw error;
  }
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { businessId, membershipId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);
    await removeBusinessMembership(
      businessId,
      membershipId,
      session.user.id,
      role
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
    console.error('Failed to remove membership.', error);
    return NextResponse.json({ error: 'Unable to remove member.' }, { status: 500 });
  }
}
