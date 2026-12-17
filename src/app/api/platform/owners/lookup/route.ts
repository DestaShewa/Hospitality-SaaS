import { NextResponse } from 'next/server';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { lookupOwnerByEmail, PlatformValidationError } from '@/modules/admin/service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const authResult = await requirePlatformAdminApi(request.headers);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  const url = new URL(request.url);
  const email = url.searchParams.get('email') ?? '';

  try {
    const result = await lookupOwnerByEmail(email);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof PlatformValidationError) {
      return NextResponse.json(
        { error: error.message, fieldErrors: error.fieldErrors },
        { status: 400 }
      );
    }

    console.error('Failed to check platform owner email.', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: 'Unable to check owner email right now.' },
      { status: 500 }
    );
  }
}
