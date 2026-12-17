import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { createCategorySchema } from '@/modules/menu/categories-schemas';
import {
  listBusinessCategories,
  createCategory,
  CategoryForbiddenError,
  CategoryConflictError,
  CategoryMenuMismatchError,
} from '@/modules/menu/categories-service';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { businessId } = await params;
    await requireBusinessContext(businessId, session.user.id);

    const { searchParams } = new URL(request.url);
    const includeArchived = searchParams.get('includeArchived') === 'true';
    const menuId = searchParams.get('menuId') ?? undefined;

    const categories = await listBusinessCategories(businessId, includeArchived, menuId);
    return NextResponse.json({ success: true, categories });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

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
    const parsed = createCategorySchema.safeParse(body);

    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const category = await createCategory(businessId, session.user.id, role, parsed.data);
    return NextResponse.json({ success: true, category }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof CategoryForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof CategoryConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof CategoryMenuMismatchError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
