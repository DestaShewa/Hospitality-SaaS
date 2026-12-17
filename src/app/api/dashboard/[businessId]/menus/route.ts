import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { createMenuSchema } from '@/modules/menu/menu-schemas';
import {
  createMenu,
  listBusinessMenus,
  MenuConflictError,
} from '@/modules/menu/menus-service';

interface RouteProps {
  params: Promise<{ businessId: string }>;
}

export async function GET(_request: Request, { params }: RouteProps) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { businessId } = await params;
    await requireBusinessContext(businessId, session.user.id);
    const menus = await listBusinessMenus(businessId);
    return NextResponse.json({ menus });
  } catch {
    return NextResponse.json({ error: 'Unable to load menus.' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteProps) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { businessId } = await params;
    await requireBusinessContext(businessId, session.user.id);
    const body: unknown = await request.json();
    const parsed = createMenuSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid menu details.' },
        { status: 400 }
      );
    }

    const menu = await createMenu(businessId, session.user.id, parsed.data);
    return NextResponse.json({ menu }, { status: 201 });
  } catch (error) {
    if (error instanceof MenuConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ error: 'Unable to create menu.' }, { status: 500 });
  }
}
