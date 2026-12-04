import { NextResponse } from 'next/server';
import { resolvePublicMenu } from '@/modules/menu/public-menu-service';

export const dynamic = 'force-dynamic';

interface PublicMenuRouteProps {
  params: Promise<{ slug: string }>;
}

export async function GET(request: Request, { params }: PublicMenuRouteProps) {
  try {
    const { slug } = await params;
    const result = await resolvePublicMenu(slug);

    if (result.kind === 'not-found') {
      return NextResponse.json(
        { error: { code: 'MENU_NOT_FOUND', message: 'Menu not found.' } },
        { status: 404 }
      );
    }

    if (result.kind === 'redirect') {
      return NextResponse.redirect(
        new URL(`/api/public/menus/${encodeURIComponent(result.slug)}`, request.url),
        308
      );
    }

    return NextResponse.json({ data: result.menu });
  } catch (error) {
    console.error('Failed to resolve public menu.', error);
    return NextResponse.json(
      { error: { code: 'MENU_UNAVAILABLE', message: 'Unable to load this menu.' } },
      { status: 500 }
    );
  }
}
