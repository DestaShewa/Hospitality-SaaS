import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthenticatedUser } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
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
  const filename = getQrDownloadFilename(business.slug);

  try {
    const url = getConfiguredPublicMenuUrl(business.slug);
    const png = await generatePublicMenuQrPng(url);
    const disposition = new URL(request.url).searchParams.get('download') === '1'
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
