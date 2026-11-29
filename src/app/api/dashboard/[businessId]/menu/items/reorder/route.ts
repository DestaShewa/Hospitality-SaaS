import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { reorderMenuItemsSchema } from '@/modules/menu/items-schemas';
import {
  reorderMenuItems,
  MenuItemForbiddenError,
  MenuItemCategoryMismatchError,
} from '@/modules/menu/items-service';

export async function POST(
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
    const parsed = reorderMenuItemsSchema.safeParse(body);

    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const items = await reorderMenuItems(
      businessId,
      parsed.data.categoryId,
      session.user.id,
      role,
      parsed.data.items
    );

    return NextResponse.json({ success: true, items });
  } catch (error: unknown) {
    if (error instanceof MenuItemForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof MenuItemCategoryMismatchError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
