import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { getPrismaClient } from '@/lib/db/prisma';
import type { CreateInvitationInput, UpdateMembershipInput } from './staff-schemas';

export const INVITATION_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;

export class StaffForbiddenError extends Error {}
export class StaffConflictError extends Error {}
export class StaffNotFoundError extends Error {}
export class InvitationInvalidError extends Error {}

function hashInvitationToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function canAssignRole(actorRole: string, requestedRole: string) {
  if (actorRole === 'PLATFORM_ADMIN') return true;
  if (actorRole === 'OWNER') return requestedRole === 'MANAGER' || requestedRole === 'STAFF';
  return actorRole === 'MANAGER' && requestedRole === 'STAFF';
}

function canManageMembership(actorRole: string, targetRole: string) {
  if (actorRole === 'PLATFORM_ADMIN') return true;
  if (actorRole === 'OWNER') return targetRole === 'MANAGER' || targetRole === 'STAFF';
  return actorRole === 'MANAGER' && targetRole === 'STAFF';
}

export async function listBusinessStaff(
  businessId: string,
  actorRole: 'OWNER' | 'MANAGER' | 'PLATFORM_ADMIN',
) {
  const prisma = getPrismaClient();
  const now = new Date();
  const visibleRoles = actorRole === 'OWNER'
    ? ['MANAGER', 'STAFF'] as const
    : actorRole === 'MANAGER'
      ? ['STAFF'] as const
      : ['OWNER', 'MANAGER', 'STAFF'] as const;

  await prisma.invitation.updateMany({
    where: { businessId, status: 'PENDING', expiresAt: { lte: now } },
    data: { status: 'EXPIRED' },
  });

  const [memberships, invitations, platformAdmins] = await Promise.all([
    prisma.businessMembership.findMany({
      where: {
        businessId,
        role: { in: [...visibleRoles] },
        user: { isPlatformAdmin: false },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        role: true,
        displayName: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.invitation.findMany({
      where: { businessId, role: { in: [...visibleRoles] } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
        acceptedAt: true,
        revokedAt: true,
        createdAt: true,
      },
    }),
    prisma.user.findMany({
      where: { isPlatformAdmin: true },
      select: { email: true },
    }),
  ]);

  const platformAdminEmails = new Set(
    platformAdmins.map((user) => user.email.toLowerCase())
  );
  return {
    memberships,
    invitations: invitations.filter(
      (invitation) => !platformAdminEmails.has(invitation.email.toLowerCase())
    ),
  };
}

export async function createBusinessInvitation(
  businessId: string,
  inviterId: string,
  actorRole: string,
  input: CreateInvitationInput
) {
  if (!canAssignRole(actorRole, input.role)) {
    throw new StaffForbiddenError('You are not authorized to assign that role.');
  }

  const prisma = getPrismaClient();
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { status: true },
  });
  if (!business || business.status === 'SUSPENDED') {
    throw new StaffNotFoundError('Business not found.');
  }

  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: input.email, mode: 'insensitive' } },
    select: { id: true, isPlatformAdmin: true, disabledAt: true },
  });
  if (existingUser?.isPlatformAdmin) {
    throw new StaffConflictError('Platform administrator accounts cannot be added to business roles.');
  }
  if (existingUser?.disabledAt) {
    throw new StaffConflictError('This account is deactivated. A platform administrator must reactivate it first.');
  }

  const existingMembership = await prisma.businessMembership.findFirst({
    where: {
      businessId,
      user: { email: { equals: input.email, mode: 'insensitive' } },
    },
    select: { id: true },
  });
  if (existingMembership) {
    throw new StaffConflictError('This person is already a member of the business.');
  }

  const pendingInvitation = await prisma.invitation.findFirst({
    where: { businessId, email: input.email, status: 'PENDING' },
    select: { id: true },
  });
  if (pendingInvitation) {
    throw new StaffConflictError('A pending invitation already exists for this email.');
  }

  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + INVITATION_EXPIRY_MS);
  const invitation = await prisma.invitation.create({
    data: {
      businessId,
      invitedById: inviterId,
      email: input.email,
      role: input.role,
      status: 'PENDING',
      tokenHash: hashInvitationToken(token),
      expiresAt,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: inviterId,
      businessId,
      action: 'BUSINESS_INVITATION_CREATED',
      targetType: 'Invitation',
      targetId: invitation.id,
      metadata: { email: input.email, role: input.role },
    },
  });

  return { invitation, token };
}

export async function revokeBusinessInvitation(
  businessId: string,
  invitationId: string,
  actorId: string,
  actorRole: string
) {
  const prisma = getPrismaClient();
  const invitation = await prisma.invitation.findFirst({
    where: { id: invitationId, businessId },
  });
  if (!invitation) throw new StaffNotFoundError('Invitation not found.');
  if (invitation.status !== 'PENDING') {
    throw new StaffConflictError('Only pending invitations can be revoked.');
  }
  if (!canManageMembership(actorRole, invitation.role)) {
    throw new StaffForbiddenError('You are not authorized to revoke this invitation.');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.invitation.updateMany({
      where: {
        id: invitation.id,
        businessId,
        status: 'PENDING',
        role: invitation.role,
      },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });
    if (updated.count !== 1) {
      throw new StaffConflictError('This invitation is no longer pending.');
    }
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        businessId,
        action: 'BUSINESS_INVITATION_REVOKED',
        targetType: 'Invitation',
        targetId: invitation.id,
      },
    });
  });
}

export async function changeBusinessMembershipRole(
  businessId: string,
  membershipId: string,
  actorId: string,
  actorRole: string,
  role: 'STAFF' | 'MANAGER' | 'OWNER'
) {
  if (actorRole !== 'OWNER' && actorRole !== 'PLATFORM_ADMIN') {
    throw new StaffForbiddenError('Only owners or platform administrators can change member roles.');
  }

  const prisma = getPrismaClient();
  return prisma.$transaction(async (tx) => {
    const membership = await tx.businessMembership.findFirst({
      where: { id: membershipId, businessId, user: { isPlatformAdmin: false } },
    });
    if (!membership) throw new StaffNotFoundError('Membership not found.');
    if (
      !canManageMembership(actorRole, membership.role) ||
      !canAssignRole(actorRole, role)
    ) {
      throw new StaffForbiddenError('You are not authorized to change this member role.');
    }
    if (membership.userId === actorId) {
      throw new StaffForbiddenError('You cannot change your own membership role.');
    }
    if (membership.role === 'OWNER' && role !== 'OWNER') {
      const ownerCount = await tx.businessMembership.count({
        where: { businessId, role: 'OWNER' },
      });
      if (ownerCount <= 1) {
        throw new StaffConflictError('The last business owner cannot be demoted.');
      }
    }

    const updated = await tx.businessMembership.update({
      where: { id: membership.id },
      data: { role },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        businessId,
        action: 'BUSINESS_MEMBERSHIP_ROLE_CHANGED',
        targetType: 'BusinessMembership',
        targetId: membership.id,
        metadata: { previousRole: membership.role, role },
      },
    });
    return updated;
  }, { isolationLevel: 'Serializable' });
}

export async function updateBusinessMembership(
  businessId: string,
  membershipId: string,
  actorId: string,
  actorRole: string,
  input: UpdateMembershipInput
) {
  const prisma = getPrismaClient();
  return prisma.$transaction(async (tx) => {
    const membership = await tx.businessMembership.findFirst({
      where: { id: membershipId, businessId, user: { isPlatformAdmin: false } },
    });
    if (!membership) throw new StaffNotFoundError('Membership not found.');
    if (!canManageMembership(actorRole, membership.role)) {
      throw new StaffForbiddenError('You are not authorized to update this member.');
    }
    if (membership.userId === actorId) {
      throw new StaffForbiddenError('You cannot update your own membership.');
    }

    const result = await tx.businessMembership.update({
      where: { id: membership.id },
      data: { displayName: input.displayName },
      select: { id: true, displayName: true, role: true },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        businessId,
        action: 'BUSINESS_MEMBERSHIP_UPDATED',
        targetType: 'BusinessMembership',
        targetId: membership.id,
        metadata: { displayName: input.displayName },
      },
    });
    return result;
  });
}

export async function removeBusinessMembership(
  businessId: string,
  membershipId: string,
  actorId: string,
  actorRole: string
) {
  const prisma = getPrismaClient();
  return prisma.$transaction(async (tx) => {
    const membership = await tx.businessMembership.findFirst({
      where: { id: membershipId, businessId, user: { isPlatformAdmin: false } },
    });
    if (!membership) throw new StaffNotFoundError('Membership not found.');
    if (actorRole !== 'PLATFORM_ADMIN' && membership.userId === actorId) {
      throw new StaffForbiddenError('You cannot remove your own membership.');
    }
    if (!canManageMembership(actorRole, membership.role)) {
      throw new StaffForbiddenError('You are not authorized to remove this member.');
    }
    if (membership.role === 'OWNER') {
      const ownerCount = await tx.businessMembership.count({
        where: { businessId, role: 'OWNER' },
      });
      if (ownerCount <= 1) {
        throw new StaffConflictError('The last business owner cannot be removed.');
      }
    }

    await tx.businessMembership.delete({ where: { id: membership.id } });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        businessId,
        action: 'BUSINESS_MEMBERSHIP_REMOVED',
        targetType: 'BusinessMembership',
        targetId: membership.id,
        metadata: { role: membership.role, removedUserId: membership.userId },
      },
    });
  }, { isolationLevel: 'Serializable' });
}

export async function registerInvitedUser(
  rawToken: string,
  input: { name: string; password: string }
) {
  if (!rawToken || rawToken.length < 32 || rawToken.length > 128) {
    throw new InvitationInvalidError('Invalid invitation.');
  }

  const prisma = getPrismaClient();
  const tokenHash = hashInvitationToken(rawToken);
  const invitation = await prisma.invitation.findUnique({ where: { tokenHash } });
  if (!invitation) throw new InvitationInvalidError('Invalid invitation.');
  if (invitation.status !== 'PENDING') {
    throw new InvitationInvalidError('This invitation is no longer pending.');
  }
  if (invitation.expiresAt <= new Date()) {
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: 'EXPIRED' },
    });
    throw new InvitationInvalidError('This invitation has expired.');
  }

  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: invitation.email, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existingUser) {
    throw new StaffConflictError('An account already exists for this email. Sign in to accept the invitation.');
  }

  const passwordHash = await hashPassword(input.password);
  try {
    return await prisma.$transaction(async (tx) => {
      const claimed = await tx.invitation.updateMany({
        where: { id: invitation.id, status: 'PENDING', expiresAt: { gt: new Date() } },
        data: { status: 'ACCEPTED', acceptedAt: new Date() },
      });
      if (claimed.count !== 1) {
        throw new InvitationInvalidError('This invitation was already used.');
      }

      const user = await tx.user.create({
        data: {
          email: invitation.email,
          name: input.name.trim(),
          emailVerified: true,
          createdById: invitation.invitedById,
        },
        select: { id: true },
      });
      await tx.account.create({
        data: {
          accountId: user.id,
          providerId: 'credential',
          userId: user.id,
          password: passwordHash,
        },
      });
      await tx.businessMembership.create({
        data: {
          businessId: invitation.businessId,
          userId: user.id,
          role: invitation.role,
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          businessId: invitation.businessId,
          action: 'BUSINESS_INVITATION_ACCEPTED',
          targetType: 'Invitation',
          targetId: invitation.id,
          metadata: { role: invitation.role, accountCreated: true },
        },
      });

      return { businessId: invitation.businessId, email: invitation.email };
    });
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'P2002'
    ) {
      throw new StaffConflictError('An account already exists for this email. Sign in to accept the invitation.');
    }
    throw error;
  }
}

export async function acceptBusinessInvitation(rawToken: string, user: {
  id: string;
  email: string;
  emailVerified: boolean;
  isPlatformAdmin?: boolean;
}) {
  if (!rawToken || rawToken.length < 32 || rawToken.length > 128) {
    throw new InvitationInvalidError('Invalid invitation.');
  }

  const prisma = getPrismaClient();
  const tokenHash = hashInvitationToken(rawToken);
  const invitation = await prisma.invitation.findUnique({ where: { tokenHash } });

  if (!invitation) throw new InvitationInvalidError('Invalid invitation.');
  if (user.isPlatformAdmin) {
    throw new InvitationInvalidError('Platform administrator accounts cannot accept business invitations.');
  }
  if (invitation.status !== 'PENDING') throw new InvitationInvalidError('This invitation is no longer pending.');
  if (invitation.expiresAt <= new Date()) {
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: 'EXPIRED' },
    });
    throw new InvitationInvalidError('This invitation has expired.');
  }
  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    throw new InvitationInvalidError('Sign in with the invited email address.');
  }
  const existingMembership = await prisma.businessMembership.findUnique({
    where: {
      businessId_userId: { businessId: invitation.businessId, userId: user.id },
    },
  });
  if (existingMembership) {
    throw new StaffConflictError('You are already a member of this business.');
  }

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.invitation.updateMany({
      where: { id: invitation.id, status: 'PENDING', expiresAt: { gt: new Date() } },
      data: { status: 'ACCEPTED', acceptedAt: new Date() },
    });
    if (claimed.count !== 1) throw new InvitationInvalidError('This invitation was already used.');

    await tx.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    });
    await tx.businessMembership.create({
      data: {
        businessId: invitation.businessId,
        userId: user.id,
        role: invitation.role,
      },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: user.id,
        businessId: invitation.businessId,
        action: 'BUSINESS_INVITATION_ACCEPTED',
        targetType: 'Invitation',
        targetId: invitation.id,
        metadata: { role: invitation.role },
      },
    });
    return invitation;
  });
}
