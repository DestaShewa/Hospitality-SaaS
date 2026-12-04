import { beforeEach, describe, expect, it, vi } from 'vitest';

const { submitPublicFeedbackMock, checkPublicFeedbackRateLimitMock } = vi.hoisted(() => ({
  submitPublicFeedbackMock: vi.fn(),
  checkPublicFeedbackRateLimitMock: vi.fn(),
}));

vi.mock('@/modules/feedback/service', () => ({
  submitPublicFeedback: submitPublicFeedbackMock,
}));

vi.mock('@/modules/feedback/rate-limit', () => ({
  checkPublicFeedbackRateLimit: checkPublicFeedbackRateLimitMock,
}));

import * as feedbackRoute from '@/app/api/public/menus/[slug]/feedback/route';

const submissionKey = '11111111-1111-4111-8111-111111111111';

function makeRequest(
  body: unknown,
  options?: { slug?: string; origin?: string; contentType?: string }
) {
  const slug = options?.slug ?? 'addis-cafe';
  const origin = options?.origin ?? 'https://menus.example';
  return new Request(`${origin}/api/public/menus/${slug}/feedback`, {
    method: 'POST',
    headers: {
      Origin: origin,
      Host: 'menus.example',
      'Content-Type': options?.contentType ?? 'application/json',
      'X-Real-IP': '198.51.100.30',
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function routeParams(slug = 'addis-cafe') {
  return { params: Promise.resolve({ slug }) };
}

describe('Public feedback POST route', () => {
  beforeEach(() => {
    submitPublicFeedbackMock.mockReset().mockResolvedValue('created');
    checkPublicFeedbackRateLimitMock.mockReset().mockReturnValue({
      allowed: true,
      retryAfterSeconds: 0,
    });
  });

  it('does not expose a public feedback retrieval handler', () => {
    expect('GET' in feedbackRoute).toBe(false);
  });

  it('accepts anonymous feedback without a rating and returns no record identifiers', async () => {
    const response = await feedbackRoute.POST(
      makeRequest({
        message: '  Great service. ',
        submissionKey,
        locale: 'EN',
        website: '',
      }),
      routeParams()
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ data: { accepted: true } });
    expect(submitPublicFeedbackMock).toHaveBeenCalledWith(
      'addis-cafe',
      expect.objectContaining({
        message: 'Great service.',
        submissionKey,
        locale: 'EN',
      })
    );
  });

  it('uses the slug, not a client-supplied business ID, to resolve the tenant', async () => {
    const response = await feedbackRoute.POST(
      makeRequest({
        message: 'Good food.',
        submissionKey,
        businessId: '22222222-2222-4222-8222-222222222222',
      }),
      routeParams('target-cafe')
    );

    expect(response.status).toBe(400);
    expect(submitPublicFeedbackMock).not.toHaveBeenCalled();
  });

  it('rejects invalid slugs, empty messages, oversized messages, and invalid ratings', async () => {
    const invalidSlug = await feedbackRoute.POST(
      makeRequest({ message: 'Good', submissionKey }, { slug: 'bad$slug' }),
      routeParams('bad$slug')
    );
    expect(invalidSlug.status).toBe(404);

    const emptyMessage = await feedbackRoute.POST(
      makeRequest({ message: '  ', submissionKey }),
      routeParams()
    );
    expect(emptyMessage.status).toBe(400);

    const oversizedMessage = await feedbackRoute.POST(
      makeRequest({ message: 'x'.repeat(1001), submissionKey }),
      routeParams()
    );
    expect(oversizedMessage.status).toBe(400);

    const invalidRating = await feedbackRoute.POST(
      makeRequest({ message: 'Good', rating: 6, submissionKey }),
      routeParams()
    );
    expect(invalidRating.status).toBe(400);
    expect(submitPublicFeedbackMock).not.toHaveBeenCalled();
  });

  it('rejects oversized payloads, honeypot submissions, and untrusted origins', async () => {
    const oversized = await feedbackRoute.POST(
      makeRequest({ message: 'x'.repeat(9000), submissionKey }),
      routeParams()
    );
    expect(oversized.status).toBe(413);

    const honeypot = await feedbackRoute.POST(
      makeRequest({ message: 'Good', submissionKey, website: 'bot-filled-this' }),
      routeParams()
    );
    expect(honeypot.status).toBe(400);

    const untrustedOrigin = await feedbackRoute.POST(
      makeRequest({ message: 'Good', submissionKey }, { origin: 'https://attacker.example' }),
      routeParams()
    );
    expect(untrustedOrigin.status).toBe(403);
    expect(submitPublicFeedbackMock).not.toHaveBeenCalled();
  });

  it('rate limits submissions and reports a retry time', async () => {
    checkPublicFeedbackRateLimitMock.mockReturnValue({
      allowed: false,
      retryAfterSeconds: 120,
    });

    const response = await feedbackRoute.POST(
      makeRequest({ message: 'Good', submissionKey }),
      routeParams()
    );

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('120');
    expect(submitPublicFeedbackMock).not.toHaveBeenCalled();
  });

  it('does not accept feedback for an unavailable business', async () => {
    submitPublicFeedbackMock.mockResolvedValue('unavailable');

    const response = await feedbackRoute.POST(
      makeRequest({ message: 'Good', submissionKey }),
      routeParams()
    );

    expect(response.status).toBe(404);
  });

  it('returns an idempotent success for an already stored submission key', async () => {
    submitPublicFeedbackMock.mockResolvedValue('duplicate');

    const response = await feedbackRoute.POST(
      makeRequest({ message: 'Good', submissionKey }),
      routeParams()
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: { accepted: true } });
  });
});
