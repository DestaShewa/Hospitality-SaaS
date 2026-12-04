import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import type { UpdateFeedbackStatusInput } from './schemas';

export type FeedbackStatusFilter = 'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export class FeedbackNotFoundError extends Error {
  constructor() {
    super('Feedback not found.');
    this.name = 'FeedbackNotFoundError';
  }
}

export class FeedbackForbiddenError extends Error {
  constructor() {
    super('Your role cannot update feedback status.');
    this.name = 'FeedbackForbiddenError';
  }
}

export async function getBusinessFeedbackOverview(
  businessId: string,
  status: FeedbackStatusFilter,
  page: number
) {
  const prisma = getPrismaClient();
  const take = 25;
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const statusWhere = status === 'ALL' ? {} : { status };

  const [counts, feedback, count] = await Promise.all([
    prisma.feedback.groupBy({
      by: ['status'],
      where: { businessId },
      _count: { _all: true },
    }),
    prisma.feedback.findMany({
      where: { businessId, ...statusWhere },
      orderBy: { createdAt: 'desc' },
      skip: (safePage - 1) * take,
      take,
      select: {
        id: true,
        rating: true,
        message: true,
        locale: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.feedback.count({
      where: { businessId, ...statusWhere },
    }),
  ]);

  const summary = { total: 0, open: 0, inProgress: 0, resolved: 0 };
  for (const row of counts) {
    const size = row._count._all;
    summary.total += size;
    if (row.status === 'OPEN') summary.open = size;
    if (row.status === 'IN_PROGRESS') summary.inProgress = size;
    if (row.status === 'RESOLVED') summary.resolved = size;
  }

  return {
    summary,
    feedback,
    pagination: {
      page: safePage,
      pageSize: take,
      total: count,
      totalPages: Math.max(1, Math.ceil(count / take)),
    },
  };
}

export async function updateBusinessFeedbackStatus(
  businessId: string,
  feedbackId: string,
  userId: string,
  role: string,
  input: UpdateFeedbackStatusInput
) {
  if (role === 'STAFF') {
    throw new FeedbackForbiddenError();
  }

  const prisma = getPrismaClient();
  const existing = await prisma.feedback.findFirst({
    where: { id: feedbackId, businessId },
    select: { id: true },
  });

  if (!existing) {
    throw new FeedbackNotFoundError();
  }

  return prisma.$transaction(async (tx) => {
    const feedback = await tx.feedback.update({
      where: { id: existing.id },
      data: { status: input.status },
      select: {
        id: true,
        rating: true,
        message: true,
        locale: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'FEEDBACK_STATUS_UPDATED',
        targetType: 'Feedback',
        targetId: feedback.id,
        metadata: { status: feedback.status },
      },
    });

    return feedback;
  });
}
