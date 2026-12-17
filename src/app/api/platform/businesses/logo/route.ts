import { NextResponse } from 'next/server';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';
import {
  ImageStorageNotConfiguredError,
  InvalidMenuImageError,
  MAX_MENU_IMAGE_BYTES,
  uploadMenuImage,
} from '@/modules/menu/image-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    assertSameOriginRequest(request);
    const authResult = await requirePlatformAdminApi(request.headers);
    if (!authResult.ok) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status });
    }

    const contentLength = Number(request.headers.get('content-length') ?? 0);
    if (contentLength > MAX_MENU_IMAGE_BYTES + 64 * 1024) {
      return NextResponse.json({ error: 'Choose an image smaller than 5 MB.' }, { status: 413 });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Choose a JPEG, PNG, or WebP image to upload.' },
        { status: 400 }
      );
    }

    const logoUrl = await uploadMenuImage('business-logos', file);
    return NextResponse.json({ logoUrl }, { status: 201 });
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 });
    }
    if (error instanceof InvalidMenuImageError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ImageStorageNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error('Failed to store a business logo.', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: 'Unable to upload this logo right now.' },
      { status: 500 }
    );
  }
}
