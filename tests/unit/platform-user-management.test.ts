import { beforeEach, describe, expect, it, vi } from 'vitest';

const userFindMany = vi.fn();
const businessFindMany = vi.fn();
const userFindFirst = vi.fn();
const invitationFindMany = vi.fn();
const membershipFindMany = vi.fn();
const membershipCount = vi.fn();
const transaction = vi.fn();
const userUpdate = vi.fn();
const sessionDeleteMany = vi.fn();
const auditCreate = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    user: {
      findMany: userFindMany,
      findFirst: userFindFirst,
    },
    business: { findMany: businessFindMany },
    invitation: { findMany: invitationFindMany },
    businessMembership: {
      findMany: membershipFindMany,
      count: membershipCount,
    },
    $transaction: transaction,
  }),
}));

import {
  PlatformUserConflictError,
  PlatformUserForbiddenError,
  getPlatformUserManagementData,
  updatePlatformUser,
} from '@/modules/admin/user-management-service';

describe('Platform user management', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('lists only non-admin user accounts and selectable businesses', async () => {
    userFindMany.mockResolvedValue([]);
    businessFindMany.mockResolvedValue([]);
    invitationFindMany.mockResolvedValue([]);

    await getPlatformUserManagementData();

    expect(userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isPlatformAdmin: false } })
    );
    expect(businessFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: { not: 'SUSPENDED' } } })
    );
  });

  it('deactivates an account, revokes its sessions, and writes an audit event', async () => {
    userFindFirst.mockResolvedValue({ id: 'target-user', email: 'staff@example.com' });
    membershipFindMany.mockResolvedValue([]);
    userUpdate.mockResolvedValue({
      id: 'target-user',
      name: 'Staff User',
      email: 'staff@example.com',
      disabledAt: new Date(),
    });
    transaction.mockImplementation(async (callback) =>
      callback({
        businessMembership: { findMany: membershipFindMany, count: membershipCount },
        user: { update: userUpdate },
        session: { deleteMany: sessionDeleteMany },
        auditLog: { create: auditCreate },
      })
    );

    await updatePlatformUser('00000000-0000-4000-8000-000000000001', 'admin-user', {
      active: false,
    });

    expect(sessionDeleteMany).toHaveBeenCalledWith({
      where: { userId: 'target-user' },
    });
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'PLATFORM_USER_DEACTIVATED',
          targetType: 'User',
        }),
      })
    );
  });

  it('prevents self-deactivation and deactivating the last business owner', async () => {
    const adminId = '00000000-0000-4000-8000-000000000001';
    userFindFirst.mockResolvedValue({ id: adminId, email: 'admin@example.com' });
    await expect(
      updatePlatformUser(adminId, adminId, {
        active: false,
      })
    ).rejects.toBeInstanceOf(PlatformUserForbiddenError);

    userFindFirst.mockResolvedValue({ id: 'owner-user', email: 'owner@example.com' });
    membershipFindMany.mockResolvedValue([{ businessId: 'business-a' }]);
    membershipCount.mockResolvedValue(1);
    transaction.mockImplementation(async (callback) =>
      callback({
        businessMembership: { findMany: membershipFindMany, count: membershipCount },
        user: { update: userUpdate },
        session: { deleteMany: sessionDeleteMany },
        auditLog: { create: auditCreate },
      })
    );
    await expect(
      updatePlatformUser('00000000-0000-4000-8000-000000000002', 'admin-user', {
        active: false,
      })
    ).rejects.toBeInstanceOf(PlatformUserConflictError);
  });

  it('rejects duplicate email changes before updating an account', async () => {
    userFindFirst
      .mockResolvedValueOnce({ id: 'target-user', email: 'old@example.com' })
      .mockResolvedValueOnce({ id: 'other-user' });

    await expect(
      updatePlatformUser('00000000-0000-4000-8000-000000000001', 'admin-user', {
        email: 'other@example.com',
      })
    ).rejects.toBeInstanceOf(PlatformUserConflictError);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('clears email verification and revokes sessions when Admin changes an email', async () => {
    const userId = '00000000-0000-4000-8000-000000000003';
    userFindFirst
      .mockResolvedValueOnce({ id: userId, email: 'old@example.com' })
      .mockResolvedValueOnce({ id: userId });
    userUpdate.mockResolvedValue({
      id: 'target-user',
      name: 'User',
      email: 'new@example.com',
      disabledAt: null,
    });
    transaction.mockImplementation(async (callback) =>
      callback({
        businessMembership: { findMany: membershipFindMany, count: membershipCount },
        user: { update: userUpdate },
        session: { deleteMany: sessionDeleteMany },
        auditLog: { create: auditCreate },
      })
    );

    await updatePlatformUser(userId, 'admin-user', { email: 'new@example.com' });

    expect(userUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'new@example.com',
          emailVerified: false,
        }),
      })
    );
    expect(sessionDeleteMany).toHaveBeenCalledWith({
      where: { userId },
    });
  });
});
