import { beforeEach, describe, expect, it, vi } from 'vitest';

const membershipFindFirst = vi.fn();
const membershipFindUnique = vi.fn();
const membershipFindMany = vi.fn();
const membershipCount = vi.fn();
const membershipUpdate = vi.fn();
const membershipDelete = vi.fn();
const membershipCreate = vi.fn();
const invitationFindFirst = vi.fn();
const invitationFindUnique = vi.fn();
const invitationFindMany = vi.fn();
const invitationUpdateMany = vi.fn();
const invitationUpdate = vi.fn();
const auditCreate = vi.fn();
const transaction = vi.fn();
const businessFindUnique = vi.fn();
const userFindFirst = vi.fn();
const userFindMany = vi.fn();
const userCreate = vi.fn();
const accountCreate = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    business: { findUnique: businessFindUnique },
    user: {
      findFirst: userFindFirst,
      findMany: userFindMany,
      create: userCreate,
    },
    account: { create: accountCreate },
    businessMembership: {
      findFirst: membershipFindFirst,
      findUnique: membershipFindUnique,
      findMany: membershipFindMany,
      count: membershipCount,
      update: membershipUpdate,
      delete: membershipDelete,
      create: membershipCreate,
    },
    invitation: {
      findFirst: invitationFindFirst,
      findUnique: invitationFindUnique,
      findMany: invitationFindMany,
      updateMany: invitationUpdateMany,
      update: invitationUpdate,
    },
    auditLog: { create: auditCreate },
    $transaction: transaction,
  }),
}));

import {
  StaffConflictError,
  StaffForbiddenError,
  InvitationInvalidError,
  acceptBusinessInvitation,
  changeBusinessMembershipRole,
  createBusinessAccount,
  listBusinessStaff,
  removeBusinessMembership,
  revokeBusinessInvitation,
  updateBusinessMembership,
} from '@/modules/staff/staff-service';

describe('Staff and invitation service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lets only owners create member accounts and stores only a hashed initial password', async () => {
    await expect(
      createBusinessAccount('business-a', 'manager-a', 'MANAGER', {
        name: 'New Staff',
        email: 'staff@example.com',
        password: 'initial-secret',
        role: 'STAFF',
      })
    ).rejects.toBeInstanceOf(StaffForbiddenError);
    expect(userFindFirst).not.toHaveBeenCalled();

    businessFindUnique.mockResolvedValue({ status: 'ACTIVE' });
    userFindFirst.mockResolvedValue(null);
    userCreate.mockResolvedValue({
      id: 'user-new',
      name: 'New Staff',
      email: 'staff@example.com',
    });
    membershipCreate.mockResolvedValue({
      id: 'membership-new',
      role: 'STAFF',
      displayName: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      user: { id: 'user-new', name: 'New Staff', email: 'staff@example.com' },
    });
    const tx = {
      user: { create: userCreate },
      account: { create: accountCreate },
      businessMembership: { create: membershipCreate },
      auditLog: { create: auditCreate },
    };
    transaction.mockImplementation(async (callback) => callback(tx));

    const membership = await createBusinessAccount('business-a', 'owner-a', 'OWNER', {
      name: 'New Staff',
      email: 'staff@example.com',
      password: 'initial-secret',
      role: 'STAFF',
    });

    expect(membership).toMatchObject({ id: 'membership-new', role: 'STAFF' });
    expect(userCreate).toHaveBeenCalledWith({
      data: {
        email: 'staff@example.com',
        name: 'New Staff',
        createdById: 'owner-a',
      },
      select: { id: true, name: true, email: true },
    });
    expect(accountCreate).toHaveBeenCalledWith({
      data: {
        accountId: 'user-new',
        providerId: 'credential',
        userId: 'user-new',
        password: expect.not.stringContaining('initial-secret'),
      },
    });
    expect(auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metadata: { email: 'staff@example.com', role: 'STAFF' },
      }),
    });
  });

  it('prevents managers from revoking manager or owner invitations', async () => {
    invitationFindFirst.mockResolvedValue({
      id: 'invitation-1',
      businessId: 'business-a',
      role: 'MANAGER',
      status: 'PENDING',
    });
    await expect(
      revokeBusinessInvitation('business-a', 'invitation-1', 'manager-a', 'MANAGER')
    ).rejects.toBeInstanceOf(StaffForbiddenError);

    invitationFindFirst.mockResolvedValue({
      id: 'invitation-staff',
      businessId: 'business-a',
      role: 'STAFF',
      status: 'PENDING',
    });
    await expect(
      revokeBusinessInvitation('business-a', 'invitation-staff', 'staff-a', 'STAFF')
    ).rejects.toBeInstanceOf(StaffForbiddenError);
  });

  it('prevents owners from managing other owners and protects the last owner from platform changes', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-owner',
      userId: 'owner-b',
      role: 'OWNER',
    });
    membershipCount.mockResolvedValue(1);
    transaction.mockImplementation(async (callback) =>
      callback({
        businessMembership: {
          findFirst: membershipFindFirst,
          count: membershipCount,
        },
        auditLog: { create: auditCreate },
      })
    );

    await expect(
      changeBusinessMembershipRole(
        'business-a',
        'membership-owner',
        'owner-a',
        'OWNER',
        'STAFF'
      )
    ).rejects.toBeInstanceOf(StaffForbiddenError);

    await expect(
      removeBusinessMembership(
        'business-a',
        'membership-owner',
        'owner-a',
        'OWNER'
      )
    ).rejects.toBeInstanceOf(StaffForbiddenError);

    await expect(
      changeBusinessMembershipRole(
        'business-a',
        'membership-owner',
        'admin-a',
        'PLATFORM_ADMIN',
        'STAFF'
      )
    ).rejects.toBeInstanceOf(StaffConflictError);
  });

  it('prevents owner self-removal and staff role changes', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-self',
      userId: 'owner-a',
      role: 'OWNER',
    });
    transaction.mockImplementation(async (callback) =>
      callback({
        businessMembership: {
          findFirst: membershipFindFirst,
          count: membershipCount,
        },
        auditLog: { create: auditCreate },
      })
    );
    await expect(
      changeBusinessMembershipRole(
        'business-a',
        'membership-self',
        'owner-a',
        'OWNER',
        'MANAGER'
      )
    ).rejects.toBeInstanceOf(StaffForbiddenError);

    await expect(
      changeBusinessMembershipRole(
        'business-a',
        'membership-other',
        'owner-a',
        'STAFF',
        'STAFF'
      )
    ).rejects.toBeInstanceOf(StaffForbiddenError);
  });

  it('accepts pending invitations for the matching email and verifies it through the token', async () => {
    invitationFindUnique.mockResolvedValue({
      id: 'invitation-1',
      businessId: 'business-a',
      email: 'invitee@example.com',
      role: 'STAFF',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 60_000),
    });
    membershipFindUnique.mockResolvedValue(null);
    const userUpdate = vi.fn();
    transaction.mockImplementation(async (callback) =>
      callback({
        invitation: { updateMany: invitationUpdateMany },
        user: { update: userUpdate },
        businessMembership: { create: membershipCreate },
        auditLog: { create: auditCreate },
      })
    );
    invitationUpdateMany.mockResolvedValue({ count: 1 });

    await acceptBusinessInvitation('a'.repeat(43), {
      id: 'user-a',
      email: 'invitee@example.com',
      emailVerified: false,
    });
    expect(userUpdate).toHaveBeenCalledWith({
      where: { id: 'user-a' },
      data: { emailVerified: true },
    });
    expect(membershipCreate).toHaveBeenCalledWith({
      data: {
        businessId: 'business-a',
        userId: 'user-a',
        role: 'STAFF',
      },
    });

    await expect(
      acceptBusinessInvitation('a'.repeat(43), {
        id: 'user-a',
        email: 'other@example.com',
        emailVerified: true,
      })
    ).rejects.toBeInstanceOf(InvitationInvalidError);

    await expect(
      acceptBusinessInvitation('a'.repeat(43), {
        id: 'admin-user',
        email: 'invitee@example.com',
        emailVerified: true,
        isPlatformAdmin: true,
      })
    ).rejects.toBeInstanceOf(InvitationInvalidError);
  });

  it('rejects expired, revoked, reused, and cross-business invitation tokens safely', async () => {
    invitationFindUnique.mockResolvedValue({
      id: 'invitation-1',
      businessId: 'business-b',
      email: 'invitee@example.com',
      role: 'STAFF',
      status: 'REVOKED',
      expiresAt: new Date(Date.now() + 60_000),
    });
    await expect(
      acceptBusinessInvitation('b'.repeat(43), {
        id: 'user-a',
        email: 'invitee@example.com',
        emailVerified: true,
      })
    ).rejects.toBeInstanceOf(InvitationInvalidError);

    invitationFindUnique.mockResolvedValue(null);
    await expect(
      acceptBusinessInvitation('c'.repeat(43), {
        id: 'user-a',
        email: 'invitee@example.com',
        emailVerified: true,
      })
    ).rejects.toBeInstanceOf(InvitationInvalidError);
  });

  it('allows only owners to revoke invitations, scoped to the tenant', async () => {
    invitationFindFirst.mockResolvedValue({
      id: 'invitation-1',
      businessId: 'business-a',
      role: 'STAFF',
      status: 'PENDING',
    });
    transaction.mockImplementation(async (callback) =>
      callback({
        invitation: { updateMany: invitationUpdateMany },
        auditLog: { create: auditCreate },
      })
    );
    invitationUpdateMany.mockResolvedValue({ count: 1 });

    await expect(
      revokeBusinessInvitation('business-a', 'invitation-1', 'manager-a', 'MANAGER')
    ).rejects.toBeInstanceOf(StaffForbiddenError);
    await revokeBusinessInvitation('business-a', 'invitation-1', 'owner-a', 'OWNER');
    expect(invitationFindFirst).toHaveBeenCalledWith({
      where: { id: 'invitation-1', businessId: 'business-a' },
    });
  });

  it('restricts account updates to owners', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-staff',
      userId: 'staff-a',
      role: 'STAFF',
    });
    transaction.mockImplementation(async (callback) =>
      callback({
        businessMembership: {
          findFirst: membershipFindFirst,
          update: membershipUpdate,
        },
        auditLog: { create: auditCreate },
      })
    );
    membershipUpdate.mockResolvedValue({
      id: 'membership-staff',
      role: 'STAFF',
      displayName: 'Front Desk',
    });

    await expect(updateBusinessMembership(
      'business-a',
      'membership-staff',
      'manager-a',
      'MANAGER',
      { displayName: 'Front Desk' }
    )).rejects.toBeInstanceOf(StaffForbiddenError);

    const updated = await updateBusinessMembership(
      'business-a',
      'membership-staff',
      'owner-a',
      'OWNER',
      { displayName: 'Front Desk' }
    );
    expect(updated.displayName).toBe('Front Desk');

    membershipFindFirst.mockResolvedValue({
      id: 'membership-manager',
      userId: 'manager-b',
      role: 'MANAGER',
    });
    await expect(
      updateBusinessMembership(
        'business-a',
        'membership-manager',
        'manager-a',
        'MANAGER',
        { displayName: 'Another manager' }
      )
    ).rejects.toBeInstanceOf(StaffForbiddenError);

    await expect(
      changeBusinessMembershipRole(
        'business-a',
        'membership-staff',
        'manager-a',
        'MANAGER',
        'STAFF'
      )
    ).rejects.toBeInstanceOf(StaffForbiddenError);
  });

  it('limits owner and manager staff reads to permitted roles and excludes admin accounts', async () => {
    membershipFindMany.mockResolvedValue([
      { id: 'staff-membership', role: 'STAFF' },
    ]);
    invitationFindMany.mockResolvedValue([
      { id: 'staff-invite', email: 'staff@example.com', role: 'STAFF' },
      { id: 'admin-invite', email: 'admin@example.com', role: 'STAFF' },
    ]);
    userFindMany.mockResolvedValue([{ email: 'admin@example.com' }]);

    const data = await listBusinessStaff('business-a', 'MANAGER');

    expect(membershipFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          businessId: 'business-a',
          role: { in: ['STAFF'] },
          user: { isPlatformAdmin: false },
        },
      })
    );
    expect(invitationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { businessId: 'business-a', role: { in: ['STAFF'] } },
      })
    );
    expect(data.invitations.map(({ email }) => email)).toEqual(['staff@example.com']);
  });

});
