import { NextResponse } from 'next/server';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { recordPublicMenuVisit } from '@/modules/analytics/analytics-service';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    assertSameOriginRequest(request);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ success: false }, { status: 403 });
    }
    throw error;
  }

  try {
    const { slug } = await params;
    const recorded = await recordPublicMenuVisit(slug);
    return NextResponse.json({ success: recorded }, { status: recorded ? 201 : 404 });
  } catch (error) {
    console.error('Public menu visit tracking failed.', error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
