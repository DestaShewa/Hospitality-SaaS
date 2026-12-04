import { NextResponse } from 'next/server';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import {
  StaffConflictError,
  StaffForbiddenError,
  StaffNotFoundError,
  revokeBusinessInvitation,
} from '@/modules/staff/staff-service';

interface RevokeInvitationRouteProps {
  params: Promise<{ businessId: string; invitationId: string }>;
}

export async function POST(request: Request, { params }: RevokeInvitationRouteProps) {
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

  try {
    const { businessId, invitationId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);
    await revokeBusinessInvitation(businessId, invitationId, session.user.id, role);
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
    console.error('Failed to revoke staff invitation.', error);
    return NextResponse.json({ error: 'Unable to revoke invitation.' }, { status: 500 });
  }
}
