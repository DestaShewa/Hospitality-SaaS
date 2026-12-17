import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { reorderCategoriesSchema } from '@/modules/menu/categories-schemas';
import {
  reorderCategories,
  CategoryForbiddenError,
} from '@/modules/menu/categories-service';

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
    const parsed = reorderCategoriesSchema.safeParse(body);

    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const categories = await reorderCategories(
      businessId,
      session.user.id,
      role,
      parsed.data.items,
      parsed.data.menuId
    );

    return NextResponse.json({ success: true, categories });
  } catch (error: unknown) {
    if (error instanceof CategoryForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
