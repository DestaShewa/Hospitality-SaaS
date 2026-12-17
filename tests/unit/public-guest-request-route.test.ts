import { beforeEach, describe, expect, it, vi } from 'vitest';

const { submitPublicGuestRequestMock, rateLimitMock } = vi.hoisted(() => ({
  submitPublicGuestRequestMock: vi.fn(),
  rateLimitMock: vi.fn(),
}));

vi.mock('@/modules/guest-requests/service', () => ({
  submitPublicGuestRequest: submitPublicGuestRequestMock,
  GuestRequestUnavailableError: class GuestRequestUnavailableError extends Error {},
  GuestRequestValidationError: class GuestRequestValidationError extends Error {},
}));

vi.mock('@/modules/feedback/rate-limit', () => ({
  checkPublicGuestRequestRateLimit: rateLimitMock,
}));

import * as guestRequestRoute from '@/app/api/public/menus/[slug]/requests/route';

const menuItemId = '11111111-1111-4111-8111-111111111111';
const submissionKey = '33333333-3333-4333-8333-333333333333';

function makeRequest(
  body: unknown,
  options?: { origin?: string; contentType?: string }
) {
  const origin = options?.origin ?? 'https://menus.example';
  return new Request(`${origin}/api/public/menus/addis-cafe/requests`, {
    method: 'POST',
    headers: {
      Origin: origin,
      Host: 'menus.example',
      'Content-Type': options?.contentType ?? 'application/json',
      'X-Real-IP': '198.51.100.35',
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const routeParams = { params: Promise.resolve({ slug: 'addis-cafe' }) };

describe('Public guest request route', () => {
  beforeEach(() => {
    submitPublicGuestRequestMock.mockReset().mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      status: 'NEW',
      createdAt: new Date('2026-04-01T10:00:00Z'),
    });
    rateLimitMock.mockReset().mockReturnValue({ allowed: true, retryAfterSeconds: 0 });
  });

  it('accepts a validated order and returns a request receipt without trusting client totals', async () => {
    const response = await guestRequestRoute.POST(
      makeRequest({
        menuSlug: 'main-menu',
        submissionKey,
        type: 'ORDER',
        items: [{ menuItemId, quantity: 2 }],
        website: '',
      }),
      routeParams
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      data: { accepted: true, status: 'NEW' },
    });
    expect(submitPublicGuestRequestMock).toHaveBeenCalledWith(
      'addis-cafe',
      expect.objectContaining({ menuSlug: 'main-menu', type: 'ORDER' })
    );
  });

  it('rejects invalid order bodies, oversized payloads, and honeypots', async () => {
    const invalid = await guestRequestRoute.POST(
      makeRequest({ menuSlug: 'main-menu', type: 'ORDER', items: [] }),
      routeParams
    );
    expect(invalid.status).toBe(400);

    const oversized = await guestRequestRoute.POST(
      makeRequest({
        menuSlug: 'main-menu',
        submissionKey,
        type: 'ASSISTANCE',
        notes: 'x'.repeat(17_000),
      }),
      routeParams
    );
    expect(oversized.status).toBe(413);

    const honeypot = await guestRequestRoute.POST(
      makeRequest({ menuSlug: 'main-menu', submissionKey, type: 'ASSISTANCE', website: 'filled' }),
      routeParams
    );
    expect(honeypot.status).toBe(400);
    expect(submitPublicGuestRequestMock).not.toHaveBeenCalled();
  });

  it('enforces same-origin requests and rate limits', async () => {
    const untrusted = await guestRequestRoute.POST(
      makeRequest({ menuSlug: 'main-menu', type: 'ASSISTANCE' }, { origin: 'https://attacker.example' }),
      routeParams
    );
    expect(untrusted.status).toBe(403);

    rateLimitMock.mockReturnValue({ allowed: false, retryAfterSeconds: 90 });
    const limited = await guestRequestRoute.POST(
      makeRequest({ menuSlug: 'main-menu', submissionKey, type: 'ASSISTANCE' }),
      routeParams
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('90');
    expect(submitPublicGuestRequestMock).not.toHaveBeenCalled();
  });
});
