import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import { slugSchema } from '@/modules/admin/schemas';
import { isBusinessPubliclyEligible } from '@/modules/subscriptions/access-control';

export type AnalyticsPeriod = 7 | 30 | 90;

export class VisitTrackingUnavailableError extends Error {}

export function isAnalyticsPeriod(value: string | undefined): value is '7' | '30' | '90' {
  return value === '7' || value === '30' || value === '90';
}

export async function recordPublicMenuVisit(rawSlug: string): Promise<boolean> {
  const parsed = slugSchema.safeParse(rawSlug);
  if (!parsed.success) return false;

  const prisma = getPrismaClient();
  const business = await prisma.business.findFirst({
    where: { slug: parsed.data, status: 'ACTIVE' },
    select: { id: true },
  });
  if (!business) return false;
  if (!(await isBusinessPubliclyEligible(business.id))) return false;

  await prisma.menuVisit.create({
    data: { businessId: business.id },
  });
  return true;
}

function utcDayStart(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export async function getBusinessAnalytics(
  businessId: string,
  period: AnalyticsPeriod,
  now = new Date()
) {
  const prisma = getPrismaClient();
  const end = now;
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - (period - 1));
  start.setUTCHours(0, 0, 0, 0);

  const [
    periodVisits,
    visitRows,
    feedbackCount,
    feedbackAverage,
    feedbackStatusCounts,
    ratingCounts,
    currentStatusCounts,
  ] = await Promise.all([
    prisma.menuVisit.count({
      where: { businessId, visitedAt: { gte: start, lte: end } },
    }),
    prisma.menuVisit.findMany({
      where: { businessId, visitedAt: { gte: start, lte: end } },
      select: { visitedAt: true },
      orderBy: { visitedAt: 'asc' },
    }),
    prisma.feedback.count({
      where: { businessId, createdAt: { gte: start, lte: end } },
    }),
    prisma.feedback.aggregate({
      where: { businessId, createdAt: { gte: start, lte: end }, rating: { not: null } },
      _avg: { rating: true },
    }),
    prisma.feedback.groupBy({
      by: ['status'],
      where: { businessId, createdAt: { gte: start, lte: end } },
      _count: { _all: true },
    }),
    prisma.feedback.groupBy({
      by: ['rating'],
      where: { businessId, createdAt: { gte: start, lte: end }, rating: { not: null } },
      _count: { _all: true },
    }),
    prisma.feedback.groupBy({
      by: ['status'],
      where: { businessId },
      _count: { _all: true },
    }),
  ]);

  const trendMap = new Map<string, number>();
  for (let offset = 0; offset < period; offset += 1) {
    const day = new Date(start);
    day.setUTCDate(day.getUTCDate() + offset);
    trendMap.set(day.toISOString().slice(0, 10), 0);
  }
  for (const visit of visitRows) {
    const key = utcDayStart(visit.visitedAt).toISOString().slice(0, 10);
    trendMap.set(key, (trendMap.get(key) ?? 0) + 1);
  }

  const periodStatus = { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0 };
  for (const row of feedbackStatusCounts) {
    periodStatus[row.status] = row._count._all;
  }
  const currentStatus = { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0 };
  for (const row of currentStatusCounts) {
    currentStatus[row.status] = row._count._all;
  }
  const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of ratingCounts) {
    if (row.rating !== null && row.rating >= 1 && row.rating <= 5) {
      ratingDistribution[row.rating as 1 | 2 | 3 | 4 | 5] = row._count._all;
    }
  }

  return {
    period,
    start: start.toISOString(),
    end: end.toISOString(),
    menuVisits: periodVisits,
    dailyVisits: Array.from(trendMap, ([date, visits]) => ({ date, visits })),
    feedback: {
      total: feedbackCount,
      averageRating: feedbackAverage._avg.rating
        ? Number(feedbackAverage._avg.rating.toFixed(2))
        : null,
      periodStatus,
      currentStatus,
      ratingDistribution,
    },
  };
}
