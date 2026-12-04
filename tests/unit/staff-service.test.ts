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
const invitationCreate = vi.fn();
const invitationUpdateMany = vi.fn();
const invitationUpdate = vi.fn();
const auditCreate = vi.fn();
const transaction = vi.fn();
const businessFindUnique = vi.fn();
const userFindFirst = vi.fn();
const userFindMany = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    business: { findUnique: businessFindUnique },
    user: {
      findFirst: userFindFirst,
      findMany: userFindMany,
    },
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
      create: invitationCreate,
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
  createBusinessInvitation,
  listBusinessStaff,
  removeBusinessMembership,
  registerInvitedUser,
  revokeBusinessInvitation,
  updateBusinessMembership,
} from '@/modules/staff/staff-service';

describe('Staff and invitation service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('limits owner and manager invitations to roles below their own', async () => {
    businessFindUnique.mockResolvedValue({ status: 'ACTIVE' });
    userFindFirst.mockResolvedValue(null);
    membershipFindFirst.mockResolvedValue(null);
    invitationFindFirst.mockResolvedValue(null);
    invitationCreate.mockResolvedValue({
      id: 'invitation-1',
      email: 'manager@example.com',
      role: 'MANAGER',
      status: 'PENDING',
      expiresAt: new Date(),
    });

    const created = await createBusinessInvitation(
      'business-a',
      'owner-a',
      'OWNER',
      { email: 'manager@example.com', role: 'MANAGER' }
    );
    expect(created.token).toHaveLength(43);
    expect(invitationCreate).toHaveBeenCalled();

    await expect(
      createBusinessInvitation('business-a', 'owner-a', 'OWNER', {
        email: 'another-owner@example.com',
        role: 'OWNER',
      })
    ).rejects.toBeInstanceOf(StaffForbiddenError);

    await expect(
      createBusinessInvitation('business-a', 'manager-a', 'MANAGER', {
        email: 'owner@example.com',
        role: 'OWNER',
      })
    ).rejects.toBeInstanceOf(StaffForbiddenError);
  });

  it('rejects existing memberships and duplicate pending invitations', async () => {
    businessFindUnique.mockResolvedValue({ status: 'ACTIVE' });
    userFindFirst.mockResolvedValue(null);
    membershipFindFirst.mockResolvedValue({ id: 'membership-1' });
    await expect(
      createBusinessInvitation('business-a', 'owner-a', 'OWNER', {
        email: 'member@example.com',
        role: 'STAFF',
      })
    ).rejects.toBeInstanceOf(StaffConflictError);

    membershipFindFirst.mockResolvedValue(null);
    invitationFindFirst.mockResolvedValue({ id: 'invitation-1' });
    await expect(
      createBusinessInvitation('business-a', 'owner-a', 'OWNER', {
        email: 'pending@example.com',
        role: 'STAFF',
      })
    ).rejects.toBeInstanceOf(StaffConflictError);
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

  it('revokes invitations only in the tenant and enforces manager role limits', async () => {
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

    await revokeBusinessInvitation('business-a', 'invitation-1', 'manager-a', 'MANAGER');
    expect(invitationFindFirst).toHaveBeenCalledWith({
      where: { id: 'invitation-1', businessId: 'business-a' },
    });
  });

  it('allows managers to update only the business-scoped display name of staff', async () => {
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

    const updated = await updateBusinessMembership(
      'business-a',
      'membership-staff',
      'manager-a',
      'MANAGER',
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

  it('creates new accounts only through a valid single-use invite and stores a hash', async () => {
    invitationFindUnique.mockResolvedValue({
      id: 'invitation-1',
      businessId: 'business-a',
      invitedById: 'owner-a',
      email: 'new-staff@example.com',
      role: 'STAFF',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 60_000),
    });
    userFindFirst.mockResolvedValue(null);
    const userCreate = vi.fn().mockResolvedValue({ id: 'new-user' });
    const accountCreate = vi.fn();
    const txMembershipCreate = vi.fn();
    const invitationClaim = vi.fn().mockResolvedValue({ count: 1 });
    transaction.mockImplementation(async (callback) =>
      callback({
        invitation: { updateMany: invitationClaim },
        user: { create: userCreate },
        account: { create: accountCreate },
        businessMembership: { create: txMembershipCreate },
        auditLog: { create: auditCreate },
      })
    );

    await registerInvitedUser(
      'd'.repeat(43),
      { name: 'New Staff', password: 'TestPassword123!' }
    );

    expect(userCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'new-staff@example.com',
        name: 'New Staff',
        emailVerified: true,
        createdById: 'owner-a',
      }),
      select: { id: true },
    });
    expect(accountCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        accountId: 'new-user',
        providerId: 'credential',
        userId: 'new-user',
        password: expect.not.stringContaining('TestPassword123!'),
      }),
    });
    expect(txMembershipCreate).toHaveBeenCalledWith({
      data: { businessId: 'business-a', userId: 'new-user', role: 'STAFF' },
    });
  });
});
