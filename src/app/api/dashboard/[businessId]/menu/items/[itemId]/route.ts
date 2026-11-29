import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { updateMenuItemSchema } from '@/modules/menu/items-schemas';
import {
  getMenuItem,
  updateMenuItem,
  archiveMenuItem,
  MenuItemForbiddenError,
  MenuItemNotFoundError,
  MenuItemCategoryMismatchError,
} from '@/modules/menu/items-service';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string; itemId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { businessId, itemId } = await params;
    await requireBusinessContext(businessId, session.user.id);

    const item = await getMenuItem(businessId, itemId);
    if (!item) {
      return NextResponse.json({ error: 'Menu item not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string; itemId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { businessId, itemId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);

    const body = await request.json();
    const parsed = updateMenuItemSchema.safeParse(body);

    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const updated = await updateMenuItem(
      businessId,
      itemId,
      session.user.id,
      role,
      parsed.data
    );

    return NextResponse.json({ success: true, item: updated });
  } catch (error: unknown) {
    if (error instanceof MenuItemForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof MenuItemCategoryMismatchError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MenuItemNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string; itemId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { businessId, itemId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);

    const archived = await archiveMenuItem(businessId, itemId, session.user.id, role);
    return NextResponse.json({ success: true, item: archived });
  } catch (error: unknown) {
    if (error instanceof MenuItemForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof MenuItemNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
