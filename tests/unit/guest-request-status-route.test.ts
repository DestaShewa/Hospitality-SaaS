import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getCurrentSessionMock,
  requireBusinessContextMock,
  updateBusinessGuestRequestStatusMock,
} = vi.hoisted(() => ({
  getCurrentSessionMock: vi.fn(),
  requireBusinessContextMock: vi.fn(),
  updateBusinessGuestRequestStatusMock: vi.fn(),
}));

vi.mock('@/modules/auth/session', () => ({
  getCurrentSession: getCurrentSessionMock,
}));

vi.mock('@/modules/tenancy/tenancy', () => ({
  requireBusinessContext: requireBusinessContextMock,
}));

vi.mock('@/modules/guest-requests/management-service', () => ({
  updateBusinessGuestRequestStatus: updateBusinessGuestRequestStatusMock,
  GuestRequestNotFoundError: class GuestRequestNotFoundError extends Error {},
  GuestRequestStatusConflictError: class GuestRequestStatusConflictError extends Error {},
}));

import { PATCH } from '@/app/api/dashboard/[businessId]/requests/[requestId]/route';

const businessId = '11111111-1111-4111-8111-111111111111';
const requestId = '22222222-2222-4222-8222-222222222222';
const userId = '33333333-3333-4333-8333-333333333333';
const params = { params: Promise.resolve({ businessId, requestId }) };

function makeRequest(body: unknown) {
  return new Request(`https://dashboard.example/api/dashboard/${businessId}/requests/${requestId}`, {
    method: 'PATCH',
    headers: {
      Origin: 'https://dashboard.example',
      Host: 'dashboard.example',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

describe('Guest request status route', () => {
  beforeEach(() => {
    getCurrentSessionMock.mockReset().mockResolvedValue({ user: { id: userId } });
    requireBusinessContextMock.mockReset().mockResolvedValue({ role: 'STAFF' });
    updateBusinessGuestRequestStatusMock.mockReset().mockResolvedValue({
      id: requestId,
      status: 'ACKNOWLEDGED',
      updatedAt: new Date('2026-04-01T10:00:00Z'),
    });
  });

  it('requires an authenticated tenant member and delegates scoped status updates', async () => {
    const response = await PATCH(makeRequest({ status: 'ACKNOWLEDGED' }), params);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      request: {
        id: requestId,
        status: 'ACKNOWLEDGED',
        updatedAt: '2026-04-01T10:00:00.000Z',
      },
    });
    expect(requireBusinessContextMock).toHaveBeenCalledWith(businessId, userId);
    expect(updateBusinessGuestRequestStatusMock).toHaveBeenCalledWith(
      businessId,
      requestId,
      userId,
      { status: 'ACKNOWLEDGED' }
    );
  });

  it('rejects unauthenticated and invalid status updates', async () => {
    getCurrentSessionMock.mockResolvedValueOnce(null);
    const unauthenticated = await PATCH(makeRequest({ status: 'ACKNOWLEDGED' }), params);
    expect(unauthenticated.status).toBe(401);

    const invalid = await PATCH(makeRequest({ status: 'NEW' }), params);
    expect(invalid.status).toBe(400);
    expect(updateBusinessGuestRequestStatusMock).not.toHaveBeenCalled();
  });
});
