import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import type { z } from 'zod';
import { updateSubscriptionSchema } from './subscription-schemas';

export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;

export class SubscriptionValidationError extends Error {}
export class SubscriptionNotEligibleError extends Error {}

export async function getBusinessSubscription(businessId: string) {
  const prisma = getPrismaClient();
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      nameEn: true,
      status: true,
      suspendedAt: true,
      suspensionReason: true,
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });
  return business;
}

export async function assignBusinessSubscription(
  businessId: string,
  actorId: string,
  input: UpdateSubscriptionInput
) {
  const prisma = getPrismaClient();
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true },
  });
  if (!business) throw new SubscriptionValidationError('Business not found.');

  return prisma.$transaction(async (tx) => {
    if (input.status === 'ACTIVE' || input.status === 'TRIAL') {
      await tx.subscription.updateMany({
        where: {
          businessId,
          status: { in: ['TRIAL', 'ACTIVE'] },
        },
        data: { status: 'EXPIRED' },
      });
    }

    const subscription = await tx.subscription.create({
      data: {
        businessId,
        planName: input.planName,
        status: input.status,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        notes: input.notes ?? null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        businessId,
        action: 'SUBSCRIPTION_UPDATED',
        targetType: 'Subscription',
        targetId: subscription.id,
        metadata: {
          planName: subscription.planName,
          status: subscription.status,
          startsAt: subscription.startsAt.toISOString(),
          endsAt: subscription.endsAt?.toISOString() ?? null,
        },
      },
    });
    return subscription;
  });
}

export async function setBusinessAdministrativeStatus(
  businessId: string,
  actorId: string,
  status: 'ACTIVE' | 'SUSPENDED',
  reason?: string | null
) {
  const prisma = getPrismaClient();
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true, status: true },
  });
  if (!business) throw new SubscriptionValidationError('Business not found.');

  if (status === 'ACTIVE') {
    const latest = await prisma.subscription.findFirst({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      select: { status: true, startsAt: true, endsAt: true },
    });
    if (
      latest &&
      (latest.status === 'CANCELED' ||
        latest.status === 'EXPIRED' ||
        (latest.status === 'ACTIVE' && latest.endsAt && latest.endsAt <= new Date()))
    ) {
      throw new SubscriptionNotEligibleError(
        'Reactivate requires an eligible active, trial, or past-due subscription.'
      );
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.business.update({
      where: { id: businessId },
      data:
        status === 'SUSPENDED'
          ? { status: 'SUSPENDED', suspendedAt: new Date(), suspensionReason: reason ?? null }
          : { status: 'ACTIVE', suspendedAt: null, suspensionReason: null },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        businessId,
        action: status === 'SUSPENDED' ? 'BUSINESS_SUSPENDED' : 'BUSINESS_REACTIVATED',
        targetType: 'Business',
        targetId: businessId,
        metadata: { status, reason: reason ?? null },
      },
    });
    return updated;
  });
}
