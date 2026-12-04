import { describe, expect, it } from 'vitest';
import { publicFeedbackSubmissionSchema } from '@/modules/feedback/schemas';

const validSubmission = {
  message: '  Great coffee and welcoming service.  ',
  submissionKey: '11111111-1111-4111-8111-111111111111',
};

describe('Public feedback schema', () => {
  it('trims and accepts a required message without a rating', () => {
    expect(publicFeedbackSubmissionSchema.parse(validSubmission)).toMatchObject({
      message: 'Great coffee and welcoming service.',
      submissionKey: validSubmission.submissionKey,
    });
  });

  it('accepts ratings from one through five and rejects invalid ratings', () => {
    for (const rating of [1, 2, 3, 4, 5]) {
      expect(
        publicFeedbackSubmissionSchema.safeParse({ ...validSubmission, rating }).success
      ).toBe(true);
    }

    for (const rating of [0, 6, 2.5, '5', null]) {
      expect(
        publicFeedbackSubmissionSchema.safeParse({ ...validSubmission, rating }).success
      ).toBe(false);
    }
  });

  it('rejects empty or oversized messages and invalid idempotency keys', () => {
    expect(
      publicFeedbackSubmissionSchema.safeParse({ ...validSubmission, message: '  ' }).success
    ).toBe(false);
    expect(
      publicFeedbackSubmissionSchema.safeParse({
        ...validSubmission,
        message: 'x'.repeat(1001),
      }).success
    ).toBe(false);
    expect(
      publicFeedbackSubmissionSchema.safeParse({
        ...validSubmission,
        submissionKey: 'not-a-uuid',
      }).success
    ).toBe(false);
  });

  it('rejects unexpected personal or business identifiers', () => {
    expect(
      publicFeedbackSubmissionSchema.safeParse({
        ...validSubmission,
        businessId: '22222222-2222-4222-8222-222222222222',
        email: 'guest@example.com',
      }).success
    ).toBe(false);
  });
});
