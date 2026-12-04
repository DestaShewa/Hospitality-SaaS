import { beforeEach, describe, expect, it, vi } from 'vitest';

const { recordPublicMenuVisitMock } = vi.hoisted(() => ({
  recordPublicMenuVisitMock: vi.fn(),
}));
vi.mock('@/modules/analytics/analytics-service', () => ({
  recordPublicMenuVisit: recordPublicMenuVisitMock,
}));
vi.mock('@/modules/auth/origin', () => ({
  ForbiddenOriginError: class ForbiddenOriginError extends Error {},
  assertSameOriginRequest: vi.fn(),
}));

import { POST } from '@/app/api/public/menus/[slug]/visit/route';

describe('Public menu visit route', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a minimal success and never accepts a client business id', async () => {
    recordPublicMenuVisitMock.mockResolvedValue(true);
    const response = await POST(
      new Request('http://localhost/api/public/menus/addis-cafe/visit', {
        method: 'POST',
        headers: { Origin: 'http://localhost', Host: 'localhost' },
        body: JSON.stringify({ businessId: 'private-id' }),
      }),
      { params: Promise.resolve({ slug: 'addis-cafe' }) }
    );
    expect(response.status).toBe(201);
    expect(recordPublicMenuVisitMock).toHaveBeenCalledWith('addis-cafe');
  });

  it('safely ignores nonexistent or inactive menus', async () => {
    recordPublicMenuVisitMock.mockResolvedValue(false);
    const response = await POST(
      new Request('http://localhost/api/public/menus/missing/visit', {
        method: 'POST',
        headers: { Origin: 'http://localhost', Host: 'localhost' },
      }),
      { params: Promise.resolve({ slug: 'missing' }) }
    );
    expect(response.status).toBe(404);
  });
});
