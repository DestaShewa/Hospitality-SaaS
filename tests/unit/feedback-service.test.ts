import { beforeEach, describe, expect, it, vi } from 'vitest';

const businessFindFirstMock = vi.fn();
const feedbackCreateMock = vi.fn();

vi.mock('server-only', () => ({}));

vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    business: { findFirst: businessFindFirstMock },
    feedback: { create: feedbackCreateMock },
  }),
}));

import { submitPublicFeedback } from '@/modules/feedback/service';

describe('Public feedback service', () => {
  const businessId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const input = {
    message: 'Loved the coffee.',
    rating: 5,
    locale: 'EN' as const,
    submissionKey: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    website: '',
  };

  beforeEach(() => {
    businessFindFirstMock.mockReset();
    feedbackCreateMock.mockReset();
  });

  it('resolves an active business by slug and stores only scoped feedback fields', async () => {
    businessFindFirstMock.mockResolvedValue({ id: businessId });
    feedbackCreateMock.mockResolvedValue({ id: 'private-feedback-id' });

    await expect(submitPublicFeedback('addis-cafe', input)).resolves.toBe('created');

    expect(businessFindFirstMock).toHaveBeenCalledWith({
      where: { slug: 'addis-cafe', status: 'ACTIVE' },
      select: { id: true },
    });
    expect(feedbackCreateMock).toHaveBeenCalledWith({
      data: {
        businessId,
        rating: 5,
        message: 'Loved the coffee.',
        locale: 'EN',
        submissionKey: input.submissionKey,
      },
      select: { id: true },
    });
  });

  it('stores a null rating when the customer omits one', async () => {
    businessFindFirstMock.mockResolvedValue({ id: businessId });
    feedbackCreateMock.mockResolvedValue({ id: 'private-feedback-id' });

    await submitPublicFeedback('addis-cafe', {
      ...input,
      rating: undefined,
    });

    expect(feedbackCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ rating: null }),
      })
    );
  });

  it('rejects malformed, missing, draft, or suspended business slugs without creating feedback', async () => {
    await expect(submitPublicFeedback('bad$slug', input)).resolves.toBe('unavailable');
    expect(businessFindFirstMock).not.toHaveBeenCalled();

    businessFindFirstMock.mockResolvedValue(null);
    await expect(submitPublicFeedback('addis-cafe', input)).resolves.toBe('unavailable');
    expect(feedbackCreateMock).not.toHaveBeenCalled();
  });

  it('treats a repeated submission key as an idempotent duplicate', async () => {
    businessFindFirstMock.mockResolvedValue({ id: businessId });
    feedbackCreateMock.mockRejectedValue(Object.assign(new Error('Unique constraint'), { code: 'P2002' }));

    await expect(submitPublicFeedback('addis-cafe', input)).resolves.toBe('duplicate');
  });
});
