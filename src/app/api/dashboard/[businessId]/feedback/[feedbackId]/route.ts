import { NextResponse } from 'next/server';
import { ForbiddenOriginError, assertSameOriginRequest } from '@/modules/auth/origin';
import { getCurrentSession } from '@/modules/auth/session';
import { requireBusinessContext } from '@/modules/tenancy/tenancy';
import { updateFeedbackStatusSchema } from '@/modules/feedback/schemas';
import {
  FeedbackForbiddenError,
  FeedbackNotFoundError,
  updateBusinessFeedbackStatus,
} from '@/modules/feedback/management-service';

interface FeedbackMutationRouteProps {
  params: Promise<{ businessId: string; feedbackId: string }>;
}

export async function PATCH(request: Request, { params }: FeedbackMutationRouteProps) {
  try {
    assertSameOriginRequest(request);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 });
    }
    throw error;
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = updateFeedbackStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid feedback status.' },
      { status: 400 }
    );
  }

  try {
    const { businessId, feedbackId } = await params;
    const { role } = await requireBusinessContext(businessId, session.user.id);
    const feedback = await updateBusinessFeedbackStatus(
      businessId,
      feedbackId,
      session.user.id,
      role,
      parsed.data
    );

    return NextResponse.json({
      success: true,
      feedback: {
        id: feedback.id,
        status: feedback.status,
        updatedAt: feedback.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof FeedbackForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof FeedbackNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error('Failed to update feedback status.', error);
    return NextResponse.json({ error: 'Unable to update feedback right now.' }, { status: 500 });
  }
}
