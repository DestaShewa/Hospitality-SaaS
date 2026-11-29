import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { updateCategorySchema } from '@/modules/menu/categories-schemas';
import {
  updateCategory,
  archiveCategory,
  CategoryForbiddenError,
  CategoryConflictError,
  CategoryNotFoundError,
} from '@/modules/menu/categories-service';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string; categoryId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { businessId, categoryId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);

    const body = await request.json();
    const parsed = updateCategorySchema.safeParse(body);

    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const updated = await updateCategory(
      businessId,
      categoryId,
      session.user.id,
      role,
      parsed.data
    );

    return NextResponse.json({ success: true, category: updated });
  } catch (error: unknown) {
    if (error instanceof CategoryForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof CategoryConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string; categoryId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { businessId, categoryId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);

    const archived = await archiveCategory(businessId, categoryId, session.user.id, role);
    return NextResponse.json({ success: true, category: archived });
  } catch (error: unknown) {
    if (error instanceof CategoryForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
