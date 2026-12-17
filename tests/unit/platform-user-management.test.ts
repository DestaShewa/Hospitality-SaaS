import { beforeEach, describe, expect, it, vi } from 'vitest';

const userFindMany = vi.fn();
const businessFindMany = vi.fn();
const userFindFirst = vi.fn();
const businessFindFirst = vi.fn();
const membershipFindMany = vi.fn();
const membershipCount = vi.fn();
const transaction = vi.fn();
const userCreate = vi.fn();
const userUpdate = vi.fn();
const accountCreate = vi.fn();
const membershipCreate = vi.fn();
const sessionDeleteMany = vi.fn();
const auditCreate = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    user: {
      findMany: userFindMany,
      findFirst: userFindFirst,
    },
    business: {
      findMany: businessFindMany,
      findFirst: businessFindFirst,
    },
    businessMembership: {
      findMany: membershipFindMany,
      count: membershipCount,
    },
    $transaction: transaction,
  }),
}));

import {
  addPlatformUserMembership,
  archivePlatformUser,
  createPlatformUser,
  getPlatformUserManagementData,
  PlatformUserConflictError,
  PlatformUserForbiddenError,
  restorePlatformUser,
  updatePlatformUser,
} from '@/modules/admin/user-management-service';

describe('Platform user management', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('lists non-admin users with business categories and available businesses', async () => {
    userFindMany.mockResolvedValue([]);
    businessFindMany.mockResolvedValue([]);

    await getPlatformUserManagementData();

    expect(userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isPlatformAdmin: false } })
    );
    expect(businessFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: { not: 'SUSPENDED' } },
        select: expect.objectContaining({ businessType: true }),
      })
    );
  });

  it('creates a credential account and business membership directly', async () => {
    const tx = {
      user: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: userCreate.mockResolvedValue({
          id: 'created-user',
          name: 'Cafe Staff',
          email: 'staff@example.com',
          emailVerified: false,
          disabledAt: null,
          deletedAt: null,
          createdAt: new Date(),
        }),
      },
      business: { findFirst: businessFindFirst.mockResolvedValue({ id: 'business-1' }) },
      account: { create: accountCreate },
      businessMembership: { create: membershipCreate },
      auditLog: { create: auditCreate },
    };
    transaction.mockImplementation(async (callback) => callback(tx));
    const hashPasswordFn = vi.fn(async () => 'hashed-password');

    const result = await createPlatformUser(
      {
        name: 'Cafe Staff',
        email: 'staff@example.com',
        password: 'StrongPass123!',
        businessId: '00000000-0000-4000-8000-000000000001',
        role: 'STAFF',
      },
      'admin-user',
      hashPasswordFn
    );

    expect(hashPasswordFn).toHaveBeenCalledWith('StrongPass123!');
    expect(result.email).toBe('staff@example.com');
    expect(accountCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          providerId: 'credential',
          password: 'hashed-password',
        }),
      })
    );
    expect(membershipCreate).toHaveBeenCalledWith({
      data: {
        businessId: 'business-1',
        userId: 'created-user',
        role: 'STAFF',
      },
    });
  });

  it('adds an existing user to another business without an invitation', async () => {
    const tx = {
      user: { findFirst: vi.fn().mockResolvedValue({ id: 'existing-user' }) },
      business: { findFirst: vi.fn().mockResolvedValue({ id: 'business-2' }) },
      businessMembership: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: membershipCreate.mockResolvedValue({
          id: 'membership-2',
          role: 'MANAGER',
          businessId: 'business-2',
        }),
      },
      auditLog: { create: auditCreate },
    };
    transaction.mockImplementation(async (callback) => callback(tx));

    await addPlatformUserMembership(
      '00000000-0000-4000-8000-000000000003',
      'admin-user',
      '00000000-0000-4000-8000-000000000004',
      'MANAGER'
    );

    expect(membershipCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          businessId: '00000000-0000-4000-8000-000000000004',
          userId: '00000000-0000-4000-8000-000000000003',
          role: 'MANAGER',
        },
      })
    );
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'PLATFORM_USER_MEMBERSHIP_ADDED' }),
      })
    );
  });

  it('deactivates an account, revokes its sessions, and writes an audit event', async () => {
    userFindFirst.mockResolvedValue({
      id: 'target-user',
      email: 'staff@example.com',
      deletedAt: null,
    });
    membershipFindMany.mockResolvedValue([]);
    userUpdate.mockResolvedValue({
      id: 'target-user',
      name: 'Staff User',
      email: 'staff@example.com',
      disabledAt: new Date(),
      deletedAt: null,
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

  it('prevents self-deactivation and deactivating the last active business owner', async () => {
    const adminId = '00000000-0000-4000-8000-000000000001';
    userFindFirst.mockResolvedValue({ id: adminId, email: 'admin@example.com', deletedAt: null });
    await expect(
      updatePlatformUser(adminId, adminId, { active: false })
    ).rejects.toBeInstanceOf(PlatformUserForbiddenError);

    userFindFirst.mockResolvedValue({
      id: 'owner-user',
      email: 'owner@example.com',
      deletedAt: null,
    });
    membershipFindMany.mockResolvedValue([{ businessId: 'business-a' }]);
    membershipCount.mockResolvedValue(0);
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
      .mockResolvedValueOnce({
        id: 'target-user',
        email: 'old@example.com',
        deletedAt: null,
      })
      .mockResolvedValueOnce({ id: 'other-user' });

    await expect(
      updatePlatformUser('00000000-0000-4000-8000-000000000001', 'admin-user', {
        email: 'other@example.com',
      })
    ).rejects.toBeInstanceOf(PlatformUserConflictError);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('archives accounts recoverably and restores them without reactivating them', async () => {
    userFindFirst.mockResolvedValueOnce({
      id: 'archived-user',
      email: 'user@example.com',
      disabledAt: null,
      deletedAt: null,
    });
    membershipFindMany.mockResolvedValue([]);
    userUpdate.mockResolvedValue({
      id: 'archived-user',
      name: 'User',
      email: 'user@example.com',
      disabledAt: new Date(),
      deletedAt: new Date(),
    });
    transaction.mockImplementationOnce(async (callback) =>
      callback({
        businessMembership: { findMany: membershipFindMany, count: membershipCount },
        user: { update: userUpdate },
        session: { deleteMany: sessionDeleteMany },
        auditLog: { create: auditCreate },
      })
    );
    await archivePlatformUser(
      '00000000-0000-4000-8000-000000000003',
      'admin-user'
    );
    expect(userUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ deletedAt: expect.any(Date), disabledAt: expect.any(Date) }),
      })
    );
    expect(sessionDeleteMany).toHaveBeenCalledWith({ where: { userId: '00000000-0000-4000-8000-000000000003' } });

    userFindFirst.mockResolvedValueOnce({ id: 'archived-user' });
    userUpdate.mockResolvedValue({
      id: 'archived-user',
      name: 'User',
      email: 'user@example.com',
      disabledAt: new Date(),
      deletedAt: null,
    });
    transaction.mockImplementationOnce(async (callback) =>
      callback({ user: { update: userUpdate }, auditLog: { create: auditCreate } })
    );
    const restored = await restorePlatformUser(
      '00000000-0000-4000-8000-000000000003',
      'admin-user'
    );
    expect(restored.disabledAt).toBeTruthy();
    expect(userUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { deletedAt: null } })
    );
  });
});
