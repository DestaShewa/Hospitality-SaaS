import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { updateBusinessProfileSchema } from '@/modules/businesses/schemas';
import {
  updateBusinessProfile,
  BusinessForbiddenError,
  BusinessConflictError,
} from '@/modules/businesses/service';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { businessId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);

    const body = await request.json();
    const parsed = updateBusinessProfileSchema.safeParse(body);

    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const updated = await updateBusinessProfile(
      businessId,
      session.user.id,
      role,
      parsed.data
    );

    return NextResponse.json({ success: true, business: updated });
  } catch (error: unknown) {
    if (error instanceof BusinessForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof BusinessConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
