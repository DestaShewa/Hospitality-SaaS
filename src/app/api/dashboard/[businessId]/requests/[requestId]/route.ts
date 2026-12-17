import { NextResponse } from 'next/server';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { guestRequestStatusSchema } from '@/modules/guest-requests/schemas';
import {
  GuestRequestNotFoundError,
  GuestRequestStatusConflictError,
  updateBusinessGuestRequestStatus,
} from '@/modules/guest-requests/management-service';

interface GuestRequestMutationRouteProps {
  params: Promise<{ businessId: string; requestId: string }>;
}

export async function PATCH(request: Request, { params }: GuestRequestMutationRouteProps) {
  try {
    assertSameOriginRequest(request);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 });
    }
    throw error;
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = guestRequestStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request status.' },
      { status: 400 }
    );
  }

  const { businessId, requestId } = await params;
  await requireBusinessContext(businessId, session.user.id);

  try {
    const updated = await updateBusinessGuestRequestStatus(
      businessId,
      requestId,
      session.user.id,
      parsed.data
    );

    return NextResponse.json({
      success: true,
      request: {
        id: updated.id,
        status: updated.status,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof GuestRequestNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof GuestRequestStatusConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to update guest request status.', error);
    return NextResponse.json({ error: 'Unable to update this request right now.' }, { status: 500 });
  }
}
