import { describe, expect, it } from 'vitest';
import { checkPublicFeedbackRateLimit } from '@/modules/feedback/rate-limit';

describe('Public feedback rate limit', () => {
  it('allows five submissions per IP and slug, then reports a retry delay', () => {
    const now = 1_000_000;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(
        checkPublicFeedbackRateLimit('rate-limit-cafe-a', '198.51.100.20', now).allowed
      ).toBe(true);
    }

    expect(checkPublicFeedbackRateLimit('rate-limit-cafe-a', '198.51.100.20', now)).toEqual({
      allowed: false,
      retryAfterSeconds: 900,
    });
  });

  it('isolates limits by business and client address, and resets after the window', () => {
    const now = 2_000_000;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      checkPublicFeedbackRateLimit('rate-limit-cafe-b', '198.51.100.21', now);
    }

    expect(checkPublicFeedbackRateLimit('another-rate-limit-cafe', '198.51.100.21', now).allowed)
      .toBe(true);
    expect(checkPublicFeedbackRateLimit('rate-limit-cafe-b', '198.51.100.22', now).allowed).toBe(
      true
    );
    expect(
      checkPublicFeedbackRateLimit('rate-limit-cafe-b', '198.51.100.21', now + 900_000).allowed
    ).toBe(true);
  });
});
