import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getCurrentSessionMock,
  requireBusinessContextMock,
  updateStatusMock,
} = vi.hoisted(() => ({
  getCurrentSessionMock: vi.fn(),
  requireBusinessContextMock: vi.fn(),
  updateStatusMock: vi.fn(),
}));

vi.mock('@/modules/auth/session', () => ({
  getCurrentSession: getCurrentSessionMock,
}));
vi.mock('@/modules/tenancy/tenancy', () => ({
  requireBusinessContext: requireBusinessContextMock,
}));
vi.mock('@/modules/feedback/management-service', () => ({
  FeedbackForbiddenError: class FeedbackForbiddenError extends Error {},
  FeedbackNotFoundError: class FeedbackNotFoundError extends Error {},
  updateBusinessFeedbackStatus: updateStatusMock,
}));
vi.mock('@/modules/auth/origin', () => ({
  ForbiddenOriginError: class ForbiddenOriginError extends Error {},
  assertSameOriginRequest: vi.fn(),
}));

import { PATCH } from '@/app/api/dashboard/[businessId]/feedback/[feedbackId]/route';

function request(body: unknown) {
  return new Request('http://localhost/api/dashboard/business-a/feedback/feedback-a', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' },
    body: JSON.stringify(body),
  });
}

const routeContext = {
  params: Promise.resolve({
    businessId: 'business-a',
    feedbackId: 'feedback-a',
  }),
};

describe('Feedback status mutation route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentSessionMock.mockResolvedValue({
      user: { id: 'user-a', email: 'manager@example.com', name: 'Manager' },
    });
    requireBusinessContextMock.mockResolvedValue({ role: 'MANAGER' });
    updateStatusMock.mockResolvedValue({
      id: 'feedback-a',
      status: 'RESOLVED',
      updatedAt: new Date('2026-11-29T10:00:00.000Z'),
    });
  });

  it('requires authentication', async () => {
    getCurrentSessionMock.mockResolvedValue(null);
    const response = await PATCH(request({ status: 'RESOLVED' }), routeContext);
    expect(response.status).toBe(401);
  });

  it('rejects invalid statuses', async () => {
    const response = await PATCH(request({ status: 'ARCHIVED' }), routeContext);
    expect(response.status).toBe(400);
    expect(updateStatusMock).not.toHaveBeenCalled();
  });

  it('updates feedback only within the authorized business context', async () => {
    const response = await PATCH(request({ status: 'RESOLVED' }), routeContext);
    expect(response.status).toBe(200);
    expect(requireBusinessContextMock).toHaveBeenCalledWith('business-a', 'user-a');
    expect(updateStatusMock).toHaveBeenCalledWith(
      'business-a',
      'feedback-a',
      'user-a',
      'MANAGER',
      { status: 'RESOLVED' }
    );
  });

  it('does not expose internal details in status responses', async () => {
    const response = await PATCH(request({ status: 'IN_PROGRESS' }), routeContext);
    const body = await response.json();
    expect(body).not.toHaveProperty('message');
    expect(body).not.toHaveProperty('businessId');
  });
});
