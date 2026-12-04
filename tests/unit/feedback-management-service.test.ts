import { beforeEach, describe, expect, it, vi } from 'vitest';

const feedbackGroupByMock = vi.fn();
const feedbackFindManyMock = vi.fn();
const feedbackCountMock = vi.fn();
const feedbackFindFirstMock = vi.fn();
const feedbackUpdateMock = vi.fn();
const auditCreateMock = vi.fn();
const transactionMock = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    feedback: {
      groupBy: feedbackGroupByMock,
      findMany: feedbackFindManyMock,
      count: feedbackCountMock,
      findFirst: feedbackFindFirstMock,
      update: feedbackUpdateMock,
    },
    auditLog: { create: auditCreateMock },
    $transaction: transactionMock,
  }),
}));

import {
  FeedbackForbiddenError,
  FeedbackNotFoundError,
  getBusinessFeedbackOverview,
  updateBusinessFeedbackStatus,
} from '@/modules/feedback/management-service';

describe('Feedback management service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns tenant counts, filtered newest-first feedback, and bounded pagination', async () => {
    feedbackGroupByMock.mockResolvedValue([
      { status: 'OPEN', _count: { _all: 3 } },
      { status: 'IN_PROGRESS', _count: { _all: 2 } },
      { status: 'RESOLVED', _count: { _all: 1 } },
    ]);
    feedbackFindManyMock.mockResolvedValue([{ id: 'feedback-1', status: 'OPEN' }]);
    feedbackCountMock.mockResolvedValue(3);

    await expect(
      getBusinessFeedbackOverview('business-a', 'OPEN', 2)
    ).resolves.toMatchObject({
      summary: { total: 6, open: 3, inProgress: 2, resolved: 1 },
      pagination: { page: 2, pageSize: 25, total: 3, totalPages: 1 },
    });

    expect(feedbackFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { businessId: 'business-a', status: 'OPEN' },
        orderBy: { createdAt: 'desc' },
        skip: 25,
        take: 25,
      })
    );
  });

  it('denies Staff status updates and never queries feedback before role authorization', async () => {
    await expect(
      updateBusinessFeedbackStatus(
        'business-a',
        'feedback-1',
        'user-1',
        'STAFF',
        { status: 'RESOLVED' }
      )
    ).rejects.toBeInstanceOf(FeedbackForbiddenError);
    expect(feedbackFindFirstMock).not.toHaveBeenCalled();
  });

  it('rejects feedback that does not belong to the requested business', async () => {
    feedbackFindFirstMock.mockResolvedValue(null);

    await expect(
      updateBusinessFeedbackStatus(
        'business-a',
        'feedback-other-business',
        'user-1',
        'MANAGER',
        { status: 'IN_PROGRESS' }
      )
    ).rejects.toBeInstanceOf(FeedbackNotFoundError);
  });

  it('updates only feedback scoped to the business and creates an audit record', async () => {
    feedbackFindFirstMock.mockResolvedValue({ id: 'feedback-1' });
    transactionMock.mockImplementation(async (callback) =>
      callback({
        feedback: { update: feedbackUpdateMock },
        auditLog: { create: auditCreateMock },
      })
    );
    feedbackUpdateMock.mockResolvedValue({
      id: 'feedback-1',
      status: 'RESOLVED',
      updatedAt: new Date('2026-11-29T10:00:00.000Z'),
    });

    await updateBusinessFeedbackStatus(
      'business-a',
      'feedback-1',
      'user-1',
      'OWNER',
      { status: 'RESOLVED' }
    );

    expect(feedbackFindFirstMock).toHaveBeenCalledWith({
      where: { id: 'feedback-1', businessId: 'business-a' },
      select: { id: true },
    });
    expect(feedbackUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'feedback-1' },
        data: { status: 'RESOLVED' },
      })
    );
    expect(auditCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorUserId: 'user-1',
          businessId: 'business-a',
          action: 'FEEDBACK_STATUS_UPDATED',
          targetId: 'feedback-1',
        }),
      })
    );
  });
});
