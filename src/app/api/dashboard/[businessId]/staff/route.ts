import { NextResponse } from 'next/server';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { createBusinessAccountSchema } from '@/modules/staff/staff-schemas';
import {
  StaffConflictError,
  StaffForbiddenError,
  createBusinessAccount,
  listBusinessStaff,
} from '@/modules/staff/staff-service';

interface StaffRouteProps {
  params: Promise<{ businessId: string }>;
}

export async function GET(_request: Request, { params }: StaffRouteProps) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { businessId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);
    if (role !== 'OWNER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const data = await listBusinessStaff(businessId, role);
    return NextResponse.json({ success: true, memberships: data.memberships });
  } catch (error) {
    console.error('Failed to load business staff.', error);
    return NextResponse.json({ error: 'Unable to load staff.' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: StaffRouteProps) {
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
  const parsed = createBusinessAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid account details.' },
      { status: 400 }
    );
  }

  try {
    const { businessId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);
    const membership = await createBusinessAccount(
      businessId,
      session.user.id,
      role,
      parsed.data
    );

    return NextResponse.json({
      success: true,
      membership: {
        id: membership.id,
        role: membership.role,
        displayName: membership.displayName,
        createdAt: membership.createdAt.toISOString(),
        user: membership.user,
      },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof StaffForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof StaffConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to create business team account.', error);
    return NextResponse.json({ error: 'Unable to create team account.' }, { status: 500 });
  }
}
