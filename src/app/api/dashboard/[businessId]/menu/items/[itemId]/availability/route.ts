import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { toggleItemAvailabilitySchema } from '@/modules/menu/items-schemas';
import {
  toggleMenuItemAvailability,
  MenuItemNotFoundError,
} from '@/modules/menu/items-service';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string; itemId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { businessId, itemId } = await params;
    // Allowed for all business members (OWNER, MANAGER, STAFF)
    await requireBusinessContext(businessId, session.user.id);

    const body = await request.json();
    const parsed = toggleItemAvailabilitySchema.safeParse(body);

    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const updated = await toggleMenuItemAvailability(
      businessId,
      itemId,
      session.user.id,
      parsed.data.isAvailable
    );

    return NextResponse.json({ success: true, item: updated });
  } catch (error: unknown) {
    if (error instanceof MenuItemNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
