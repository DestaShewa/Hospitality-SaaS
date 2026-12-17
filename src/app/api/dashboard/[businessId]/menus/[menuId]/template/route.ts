import { NextResponse } from 'next/server';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { CategoryForbiddenError } from '@/modules/menu/categories-service';
import {
  CategoryTemplateConflictError,
  CategoryTemplateNotFoundError,
  createMenuCategoryStarterSet,
} from '@/modules/menu/category-templates-service';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ businessId: string; menuId: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    assertSameOriginRequest(request);
    const { businessId, menuId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);
    const categories = await createMenuCategoryStarterSet(
      businessId,
      menuId,
      session.user.id,
      role
    );
    return NextResponse.json({ categories }, { status: 201 });
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 });
    }
    if (error instanceof CategoryForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof CategoryTemplateNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof CategoryTemplateConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to apply menu category starter set.', error);
    return NextResponse.json({ error: 'Unable to apply category starters.' }, { status: 500 });
  }
}
