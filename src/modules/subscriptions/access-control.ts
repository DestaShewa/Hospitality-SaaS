import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';

export async function isBusinessPubliclyEligible(businessId: string): Promise<boolean> {
  const prisma = getPrismaClient();
  if (!('business' in prisma) || typeof prisma.business.findUnique !== 'function') {
    return true;
  }
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      status: true,
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { status: true, startsAt: true, endsAt: true },
      },
    },
  });

  if (!business || business.status !== 'ACTIVE') return false;

  const subscription = business.subscriptions[0];
  if (!subscription) return true;
  if (subscription.status === 'CANCELED' || subscription.status === 'EXPIRED') return false;
  if (subscription.status === 'PAST_DUE') return true;
  if (subscription.status === 'TRIAL' || subscription.status === 'ACTIVE') {
    const now = new Date();
    if (subscription.startsAt > now) return false;
    if (subscription.endsAt && subscription.endsAt <= now) return false;
  }
  return true;
}

export async function isBusinessSubscriptionEligible(businessId: string): Promise<boolean> {
  const prisma = getPrismaClient();
  if (!('subscription' in prisma) || typeof prisma.subscription.findFirst !== 'function') {
    return true;
  }
  const subscription = await prisma.subscription.findFirst({
    where: { businessId },
    orderBy: { createdAt: 'desc' },
    select: { status: true, startsAt: true, endsAt: true },
  });
  if (!subscription) return true;
  if (subscription.status === 'CANCELED' || subscription.status === 'EXPIRED') return false;
  if (subscription.status === 'PAST_DUE') return true;
  const now = new Date();
  if (subscription.startsAt > now) return false;
  if (subscription.endsAt && subscription.endsAt <= now) return false;
  return true;
}
