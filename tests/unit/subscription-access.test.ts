import { beforeEach, describe, expect, it, vi } from 'vitest';

const businessFindUnique = vi.fn();
const subscriptionFindFirst = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    business: { findUnique: businessFindUnique },
    subscription: { findFirst: subscriptionFindFirst },
  }),
}));

import {
  isBusinessPubliclyEligible,
  isBusinessSubscriptionEligible,
} from '@/modules/subscriptions/access-control';

describe('Business subscription access', () => {
  beforeEach(() => vi.clearAllMocks());

  it('blocks suspended, canceled, expired, and past-end active businesses publicly', async () => {
    businessFindUnique.mockResolvedValue({
      status: 'SUSPENDED',
      subscriptions: [],
    });
    await expect(isBusinessPubliclyEligible('business-a')).resolves.toBe(false);

    businessFindUnique.mockResolvedValue({
      status: 'ACTIVE',
      subscriptions: [{ status: 'CANCELED', startsAt: new Date(), endsAt: null }],
    });
    await expect(isBusinessPubliclyEligible('business-a')).resolves.toBe(false);

    businessFindUnique.mockResolvedValue({
      status: 'ACTIVE',
      subscriptions: [{
        status: 'ACTIVE',
        startsAt: new Date('2026-01-01T00:00:00.000Z'),
        endsAt: new Date('2026-11-01T00:00:00.000Z'),
      }],
    });
    await expect(isBusinessPubliclyEligible('business-a')).resolves.toBe(false);
  });

  it('allows PAST_DUE and leaves DRAFT subscription history backward-compatible', async () => {
    businessFindUnique.mockResolvedValue({
      status: 'ACTIVE',
      subscriptions: [{
        status: 'PAST_DUE',
        startsAt: new Date('2026-01-01T00:00:00.000Z'),
        endsAt: null,
      }],
    });
    await expect(isBusinessPubliclyEligible('business-a')).resolves.toBe(true);

    businessFindUnique.mockResolvedValue({ status: 'ACTIVE', subscriptions: [] });
    await expect(isBusinessPubliclyEligible('business-a')).resolves.toBe(true);
  });

  it('blocks canceled and expired subscriptions for dashboard access', async () => {
    subscriptionFindFirst.mockResolvedValue({
      status: 'CANCELED',
      startsAt: new Date(),
      endsAt: null,
    });
    await expect(isBusinessSubscriptionEligible('business-a')).resolves.toBe(false);

    subscriptionFindFirst.mockResolvedValue({
      status: 'EXPIRED',
      startsAt: new Date(),
      endsAt: null,
    });
    await expect(isBusinessSubscriptionEligible('business-a')).resolves.toBe(false);

    subscriptionFindFirst.mockResolvedValue({
      status: 'PAST_DUE',
      startsAt: new Date(),
      endsAt: null,
    });
    await expect(isBusinessSubscriptionEligible('business-a')).resolves.toBe(true);
  });
});
