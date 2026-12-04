import 'server-only';
import { notFound } from 'next/navigation';
import { getPrismaClient } from '@/lib/db/prisma';
import { isBusinessSubscriptionEligible } from '@/modules/subscriptions/access-control';

export async function getAccessibleBusinessesForUser(userId: string) {
  const prisma = getPrismaClient();
  return prisma.businessMembership.findMany({
    where: { userId },
    include: {
      business: {
        include: {
          memberships: {
            where: { role: 'OWNER' },
            include: { user: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
}

export async function requireBusinessContext(businessId: string, userId: string) {
  const prisma = getPrismaClient();
  const membership = await prisma.businessMembership.findUnique({
    where: {
      businessId_userId: {
        businessId,
        userId,
      },
    },
    include: {
      business: {
        include: {
          memberships: {
            where: { role: 'OWNER' },
            include: { user: true },
          },
        },
      },
    },
  });

  if (!membership) {
    notFound();
  }

  if (membership.business.status === 'SUSPENDED') {
    notFound();
  }
  if (!(await isBusinessSubscriptionEligible(businessId))) {
    notFound();
  }

  return {
    business: membership.business,
    membership,
    role: membership.role,
  };
}
