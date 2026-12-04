import { NextResponse } from 'next/server';
import { getAuthEnv } from '@/lib/env';
import { requirePlatformAdminApi } from '@/modules/admin/authz';
import { assertSameOriginRequest, ForbiddenOriginError } from '@/modules/auth/origin';
import { isUuid } from '@/modules/admin/schemas';
import { updateSubscriptionSchema } from '@/modules/subscriptions/subscription-schemas';
import {
  SubscriptionNotEligibleError,
  SubscriptionValidationError,
  assignBusinessSubscription,
  setBusinessAdministrativeStatus,
} from '@/modules/subscriptions/subscription-service';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const env = getAuthEnv();
    assertSameOriginRequest(request, env.trustedOrigins);
  } catch (error) {
    if (error instanceof ForbiddenOriginError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const auth = await requirePlatformAdminApi(request.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { businessId } = await params;
  if (!isUuid(businessId)) return NextResponse.json({ error: 'Invalid business.' }, { status: 400 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  try {
    const action = typeof body === 'object' && body !== null && 'action' in body
      ? String((body as { action?: unknown }).action)
      : null;

    if (action === 'SUSPEND' || action === 'REACTIVATE') {
      const reason =
        typeof body === 'object' && body !== null && 'reason' in body
          ? String((body as { reason?: unknown }).reason ?? '').trim() || null
          : null;
      const updated = await setBusinessAdministrativeStatus(
        businessId,
        auth.session.user.id,
        action === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE',
        reason
      );
      return NextResponse.json({ success: true, status: updated.status });
    }

    const parsed = updateSubscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid subscription.' },
        { status: 400 }
      );
    }
    const subscription = await assignBusinessSubscription(
      businessId,
      auth.session.user.id,
      parsed.data
    );
    return NextResponse.json({
      success: true,
      subscription: {
        id: subscription.id,
        planName: subscription.planName,
        status: subscription.status,
        startsAt: subscription.startsAt.toISOString(),
        endsAt: subscription.endsAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    if (error instanceof SubscriptionValidationError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof SubscriptionNotEligibleError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Failed to update subscription or business status.', error);
    return NextResponse.json({ error: 'Unable to update business access.' }, { status: 500 });
  }
}
