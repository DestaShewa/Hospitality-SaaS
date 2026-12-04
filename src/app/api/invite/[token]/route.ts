import { NextResponse } from 'next/server';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { getCurrentSession } from '@/modules/auth/session';
import {
  InvitationInvalidError,
  StaffConflictError,
  acceptBusinessInvitation,
} from '@/modules/staff/staff-service';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    assertSameOriginRequest(request);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 });
    }
    throw error;
  }
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

  try {
    const { token } = await params;
    const invitation = await acceptBusinessInvitation(token, session.user);
    return NextResponse.json({
      success: true,
      businessId: invitation.businessId,
    });
  } catch (error) {
    if (error instanceof InvitationInvalidError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof StaffConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to accept staff invitation.', error);
    return NextResponse.json({ error: 'Unable to accept invitation.' }, { status: 500 });
  }
}
