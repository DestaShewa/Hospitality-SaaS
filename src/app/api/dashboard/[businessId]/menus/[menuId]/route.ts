import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { updateMenuSchema } from '@/modules/menu/menu-schemas';
import {
  MenuNotFoundError,
  updateMenu,
} from '@/modules/menu/menus-service';

interface RouteProps {
  params: Promise<{ businessId: string; menuId: string }>;
}

export async function PATCH(request: Request, { params }: RouteProps) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { businessId, menuId } = await params;
    await requireBusinessContext(businessId, session.user.id);
    const body: unknown = await request.json();
    const parsed = updateMenuSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid menu details.' },
        { status: 400 }
      );
    }

    const menu = await updateMenu(businessId, menuId, session.user.id, parsed.data);
    return NextResponse.json({ menu });
  } catch (error) {
    if (error instanceof MenuNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json({ error: 'Unable to update menu.' }, { status: 500 });
  }
}
