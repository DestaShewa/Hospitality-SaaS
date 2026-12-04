import { describe, expect, it } from 'vitest';
import { updateFeedbackStatusSchema } from '@/modules/feedback/schemas';

describe('Feedback management status schema', () => {
  it('accepts only the three supported workflow statuses', () => {
    expect(updateFeedbackStatusSchema.parse({ status: 'OPEN' })).toEqual({ status: 'OPEN' });
    expect(updateFeedbackStatusSchema.parse({ status: 'IN_PROGRESS' })).toEqual({
      status: 'IN_PROGRESS',
    });
    expect(updateFeedbackStatusSchema.parse({ status: 'RESOLVED' })).toEqual({
      status: 'RESOLVED',
    });
  });

  it('rejects removed, unknown, and extra status values', () => {
    expect(updateFeedbackStatusSchema.safeParse({ status: 'NEW' }).success).toBe(false);
    expect(updateFeedbackStatusSchema.safeParse({ status: 'ARCHIVED' }).success).toBe(false);
    expect(updateFeedbackStatusSchema.safeParse({ status: 'OPEN', extra: true }).success).toBe(false);
  });
});
