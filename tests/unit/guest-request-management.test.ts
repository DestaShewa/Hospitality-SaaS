import { beforeEach, describe, expect, it, vi } from 'vitest';

const guestRequestFindFirstMock = vi.fn();
const guestRequestUpdateManyMock = vi.fn();
const auditCreateMock = vi.fn();
const transactionMock = vi.fn();

vi.mock('server-only', () => ({}));

vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    $transaction: (callback: (tx: unknown) => unknown) => transactionMock(callback),
  }),
}));

import {
  GuestRequestNotFoundError,
  GuestRequestStatusConflictError,
  updateBusinessGuestRequestStatus,
} from '@/modules/guest-requests/management-service';

const businessId = '11111111-1111-4111-8111-111111111111';
const requestId = '22222222-2222-4222-8222-222222222222';
const userId = '33333333-3333-4333-8333-333333333333';

describe('Guest request management', () => {
  beforeEach(() => {
    guestRequestFindFirstMock.mockReset();
    guestRequestUpdateManyMock.mockReset();
    auditCreateMock.mockReset().mockResolvedValue({});
    transactionMock.mockReset().mockImplementation((callback) =>
      callback({
        guestRequest: {
          findFirst: guestRequestFindFirstMock,
          updateMany: guestRequestUpdateManyMock,
        },
        auditLog: { create: auditCreateMock },
      })
    );
  });

  it('updates only a business-owned request and audits its status transition', async () => {
    const updatedAt = new Date('2026-04-01T10:00:00Z');
    guestRequestFindFirstMock
      .mockResolvedValueOnce({ id: requestId, status: 'NEW' })
      .mockResolvedValueOnce({ id: requestId, status: 'ACKNOWLEDGED', updatedAt });
    guestRequestUpdateManyMock.mockResolvedValue({ count: 1 });

    await expect(
      updateBusinessGuestRequestStatus(businessId, requestId, userId, {
        status: 'ACKNOWLEDGED',
      })
    ).resolves.toEqual({ id: requestId, status: 'ACKNOWLEDGED', updatedAt });

    expect(guestRequestFindFirstMock).toHaveBeenNthCalledWith(1, {
      where: { id: requestId, businessId },
      select: { id: true, status: true },
    });
    expect(guestRequestUpdateManyMock).toHaveBeenCalledWith({
      where: { id: requestId, businessId, status: 'NEW' },
      data: { status: 'ACKNOWLEDGED' },
    });
    expect(auditCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorUserId: userId,
          businessId,
          action: 'GUEST_REQUEST_STATUS_UPDATED',
          targetId: requestId,
          metadata: { from: 'NEW', to: 'ACKNOWLEDGED' },
        }),
      })
    );
  });

  it('rejects invalid terminal-state transitions', async () => {
    guestRequestFindFirstMock.mockResolvedValue({ id: requestId, status: 'COMPLETED' });

    await expect(
      updateBusinessGuestRequestStatus(businessId, requestId, userId, { status: 'CANCELLED' })
    ).rejects.toBeInstanceOf(GuestRequestStatusConflictError);
    expect(guestRequestUpdateManyMock).not.toHaveBeenCalled();
  });

  it('does not disclose or update requests outside the business scope', async () => {
    guestRequestFindFirstMock.mockResolvedValue(null);

    await expect(
      updateBusinessGuestRequestStatus(businessId, requestId, userId, {
        status: 'ACKNOWLEDGED',
      })
    ).rejects.toBeInstanceOf(GuestRequestNotFoundError);
    expect(guestRequestUpdateManyMock).not.toHaveBeenCalled();
  });
});
