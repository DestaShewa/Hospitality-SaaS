import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { updatePlatformBusinessBrandSchema } from '@/modules/admin/schemas';
import { updatePlatformBusinessBrand } from '@/modules/admin/service';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';

interface PlatformBusinessBrandingRouteProps {
  params: Promise<{ businessId: string }>;
}

export async function PATCH(
  request: Request,
  { params }: PlatformBusinessBrandingRouteProps
) {
  try {
    assertSameOriginRequest(request, getAuthEnv().trustedOrigins);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const authResult = await requirePlatformAdminApi(request.headers);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }
  const parsed = updatePlatformBusinessBrandSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid business brand settings.' },
      { status: 400 }
    );
  }

  try {
    const { businessId } = await params;
    const business = await updatePlatformBusinessBrand(
      businessId,
      authResult.session.user.id,
      parsed.data
    );
    if (!business) {
      return NextResponse.json({ error: 'Business not found.' }, { status: 404 });
    }
    revalidatePath('/platform');
    revalidatePath(`/platform/businesses/${businessId}`);
    return NextResponse.json({ success: true, business });
  } catch (error) {
    console.error('Failed to update platform business branding.', error);
    return NextResponse.json({ error: 'Unable to update business brand settings.' }, { status: 500 });
  }
}
