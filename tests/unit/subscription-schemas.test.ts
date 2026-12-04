import { describe, expect, it } from 'vitest';
import {
  setBusinessStatusSchema,
  updateSubscriptionSchema,
} from '@/modules/subscriptions/subscription-schemas';

describe('Subscription schemas', () => {
  it('accepts a valid manual subscription period', () => {
    expect(updateSubscriptionSchema.parse({
      planName: 'PILOT',
      status: 'ACTIVE',
      startsAt: '2026-11-01T00:00:00.000Z',
      endsAt: '2026-12-01T00:00:00.000Z',
    })).toMatchObject({ status: 'ACTIVE', planName: 'PILOT' });
  });

  it('rejects invalid plans, statuses, and reversed date ranges', () => {
    expect(updateSubscriptionSchema.safeParse({
      planName: 'ENTERPRISE',
      status: 'ACTIVE',
      startsAt: '2026-11-01T00:00:00.000Z',
    }).success).toBe(false);
    expect(updateSubscriptionSchema.safeParse({
      planName: 'PILOT',
      status: 'UNKNOWN',
      startsAt: '2026-11-01T00:00:00.000Z',
    }).success).toBe(false);
    expect(updateSubscriptionSchema.safeParse({
      planName: 'PILOT',
      status: 'ACTIVE',
      startsAt: '2026-12-01T00:00:00.000Z',
      endsAt: '2026-11-01T00:00:00.000Z',
    }).success).toBe(false);
  });

  it('validates platform suspension and reactivation status', () => {
    expect(setBusinessStatusSchema.parse({
      status: 'SUSPENDED',
      reason: '  Pilot payment review  ',
    })).toEqual({ status: 'SUSPENDED', reason: 'Pilot payment review' });
    expect(setBusinessStatusSchema.safeParse({ status: 'DRAFT' }).success).toBe(false);
  });
});
