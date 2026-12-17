import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { getPrismaClient } from '@/lib/db/prisma';
import {
  generatePublicMenuQrPng,
  getConfiguredPublicMenuUrl,
  getQrDownloadFilename,
} from '@/modules/qr/service';

export const dynamic = 'force-dynamic';

interface BusinessQrRouteProps {
  params: Promise<{ businessId: string }>;
}

export async function GET(request: Request, { params }: BusinessQrRouteProps) {
  const { user } = await requireAuthenticatedUser();
  const { businessId } = await params;

  if (!z.string().uuid().safeParse(businessId).success) {
    return NextResponse.json({ error: 'Business not found.' }, { status: 404 });
  }

  const { business } = await requireBusinessContext(businessId, user.id);
  try {
    const urlParams = new URL(request.url).searchParams;
    const menuId = urlParams.get('menuId');
    let menuSlug: string | undefined;
    if (menuId) {
      if (!z.string().uuid().safeParse(menuId).success) {
        return NextResponse.json({ error: 'Menu not found.' }, { status: 404 });
      }
      const menu = await getPrismaClient().menu.findFirst({
        where: { id: menuId, businessId, isActive: true },
        select: { slug: true },
      });
      if (!menu) return NextResponse.json({ error: 'Menu not found.' }, { status: 404 });
      menuSlug = menu.slug;
    }

    const filename = menuSlug
      ? getQrDownloadFilename(business.slug, menuSlug)
      : getQrDownloadFilename(business.slug);
    const url = menuSlug
      ? getConfiguredPublicMenuUrl(business.slug, menuSlug)
      : getConfiguredPublicMenuUrl(business.slug);
    const png = await generatePublicMenuQrPng(url);
    const disposition = urlParams.get('download') === '1'
      ? 'attachment'
      : 'inline';

    return new Response(new Uint8Array(png), {
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `${disposition}; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Failed to generate business menu QR code.', error);
    return NextResponse.json(
      { error: 'Unable to generate this business QR code.' },
      { status: 500 }
    );
  }
}
