import { beforeEach, describe, expect, it, vi } from 'vitest';

const businessFindFirst = vi.fn();
const menuVisitCreate = vi.fn();
const menuVisitCount = vi.fn();
const menuVisitFindMany = vi.fn();
const feedbackCount = vi.fn();
const feedbackAggregate = vi.fn();
const feedbackGroupBy = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    business: { findFirst: businessFindFirst },
    menuVisit: {
      create: menuVisitCreate,
      count: menuVisitCount,
      findMany: menuVisitFindMany,
    },
    feedback: {
      count: feedbackCount,
      aggregate: feedbackAggregate,
      groupBy: feedbackGroupBy,
    },
  }),
}));

import {
  getBusinessAnalytics,
  isAnalyticsPeriod,
  recordPublicMenuVisit,
} from '@/modules/analytics/analytics-service';

describe('Analytics service', () => {
  beforeEach(() => vi.clearAllMocks());

  it('only records visits for active businesses resolved by slug', async () => {
    businessFindFirst.mockResolvedValue({ id: 'business-a' });
    menuVisitCreate.mockResolvedValue({ id: 'visit-a' });

    await expect(recordPublicMenuVisit('valid-cafe')).resolves.toBe(true);
    expect(businessFindFirst).toHaveBeenCalledWith({
      where: { slug: 'valid-cafe', status: 'ACTIVE' },
      select: { id: true },
    });
    expect(menuVisitCreate).toHaveBeenCalledWith({
      data: { businessId: 'business-a' },
    });

    businessFindFirst.mockResolvedValue(null);
    await expect(recordPublicMenuVisit('missing-cafe')).resolves.toBe(false);
  });

  it('supports only the approved reporting periods', () => {
    expect(isAnalyticsPeriod('7')).toBe(true);
    expect(isAnalyticsPeriod('30')).toBe(true);
    expect(isAnalyticsPeriod('90')).toBe(true);
    expect(isAnalyticsPeriod('14')).toBe(false);
    expect(isAnalyticsPeriod(undefined)).toBe(false);
  });

  it('includes zero-visit days and separates period feedback from current status counts', async () => {
    const now = new Date('2026-11-29T12:00:00.000Z');
    menuVisitCount.mockResolvedValue(2);
    menuVisitFindMany.mockResolvedValue([
      { visitedAt: new Date('2026-11-28T10:00:00.000Z') },
      { visitedAt: new Date('2026-11-29T09:00:00.000Z') },
    ]);
    feedbackCount.mockResolvedValue(3);
    feedbackAggregate.mockResolvedValue({ _avg: { rating: 4.333333 } });
    feedbackGroupBy
      .mockResolvedValueOnce([
        { status: 'OPEN', _count: { _all: 2 } },
        { status: 'RESOLVED', _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { rating: 4, _count: { _all: 2 } },
        { rating: 5, _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { status: 'OPEN', _count: { _all: 4 } },
        { status: 'IN_PROGRESS', _count: { _all: 2 } },
        { status: 'RESOLVED', _count: { _all: 3 } },
      ]);

    const result = await getBusinessAnalytics('business-a', 7, now);

    expect(result.menuVisits).toBe(2);
    expect(result.dailyVisits).toHaveLength(7);
    expect(result.dailyVisits.find((day) => day.date === '2026-11-28')?.visits).toBe(1);
    expect(result.dailyVisits.find((day) => day.date === '2026-11-27')?.visits).toBe(0);
    expect(result.feedback.averageRating).toBe(4.33);
    expect(result.feedback.periodStatus).toEqual({ OPEN: 2, IN_PROGRESS: 0, RESOLVED: 1 });
    expect(result.feedback.currentStatus).toEqual({ OPEN: 4, IN_PROGRESS: 2, RESOLVED: 3 });
    expect(result.feedback.ratingDistribution).toMatchObject({ 4: 2, 5: 1 });
  });

  it('handles unrated feedback with a null average', async () => {
    menuVisitCount.mockResolvedValue(0);
    menuVisitFindMany.mockResolvedValue([]);
    feedbackCount.mockResolvedValue(2);
    feedbackAggregate.mockResolvedValue({ _avg: { rating: null } });
    feedbackGroupBy.mockResolvedValue([]);

    const result = await getBusinessAnalytics(
      'business-a',
      30,
      new Date('2026-11-29T12:00:00.000Z')
    );

    expect(result.menuVisits).toBe(0);
    expect(result.feedback.averageRating).toBeNull();
    expect(result.feedback.ratingDistribution).toEqual({
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    });
  });
});
