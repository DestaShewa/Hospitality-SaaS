import { NextResponse } from 'next/server';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import {
  ImageStorageNotConfiguredError,
  InvalidMenuImageError,
  MAX_MENU_IMAGE_BYTES,
  uploadMenuImage,
} from '@/modules/menu/image-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ businessId: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    assertSameOriginRequest(request);
    const { businessId } = await params;
    await requireBusinessContext(businessId, session.user.id);

    const contentLength = Number(request.headers.get('content-length') ?? 0);
    if (contentLength > MAX_MENU_IMAGE_BYTES + 64 * 1024) {
      return NextResponse.json({ error: 'Choose an image smaller than 5 MB.' }, { status: 413 });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Choose a JPEG, PNG, or WebP image to upload.' }, { status: 400 });
    }

    const imageUrl = await uploadMenuImage(businessId, file);
    return NextResponse.json({ imageUrl }, { status: 201 });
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
    console.error('Failed to store a menu image.', error);
    return NextResponse.json({ error: 'Unable to upload this image right now.' }, { status: 500 });
  }
}
