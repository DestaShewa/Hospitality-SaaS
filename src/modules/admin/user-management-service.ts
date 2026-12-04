import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import { isUuid } from './schemas';
import type { UpdatePlatformUserInput } from './user-management-schemas';

export class PlatformUserNotFoundError extends Error {}
export class PlatformUserForbiddenError extends Error {}
export class PlatformUserConflictError extends Error {}

export async function getPlatformUserManagementData() {
  const prisma = getPrismaClient();
  const [users, businesses, invitations, platformAdmins] = await Promise.all([
    prisma.user.findMany({
      where: { isPlatformAdmin: false },
      orderBy: [{ disabledAt: 'asc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        disabledAt: true,
        createdAt: true,
        createdBy: { select: { id: true, name: true, email: true } },
        memberships: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            role: true,
            business: { select: { id: true, nameEn: true } },
          },
        },
      },
    }),
    prisma.business.findMany({
      where: { status: { not: 'SUSPENDED' } },
      orderBy: { nameEn: 'asc' },
      select: { id: true, nameEn: true },
    }),
    prisma.invitation.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
        createdAt: true,
        business: { select: { id: true, nameEn: true } },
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
    users,
    businesses,
    invitations: invitations.filter(
      (invitation) => !platformAdminEmails.has(invitation.email.toLowerCase())
    ),
  };
}

export async function updatePlatformUser(
  userId: string,
  actorId: string,
  input: UpdatePlatformUserInput
) {
  if (!isUuid(userId)) throw new PlatformUserNotFoundError('User not found.');
  const prisma = getPrismaClient();
  const target = await prisma.user.findFirst({
    where: { id: userId, isPlatformAdmin: false },
    select: { id: true, email: true },
  });
  if (!target) throw new PlatformUserNotFoundError('User not found.');
  if (input.active === false && userId === actorId) {
    throw new PlatformUserForbiddenError('You cannot deactivate your own account.');
  }
  if (input.email && input.email !== target.email) {
    const conflictingUser = await prisma.user.findFirst({
      where: { email: { equals: input.email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (conflictingUser && conflictingUser.id !== userId) {
      throw new PlatformUserConflictError('An account already uses this email address.');
    }
  }
  try {
    return await prisma.$transaction(async (tx) => {
      if (input.active === false) {
        const ownerMemberships = await tx.businessMembership.findMany({
          where: { userId, role: 'OWNER' },
          select: { businessId: true },
        });
        for (const membership of ownerMemberships) {
          const ownerCount = await tx.businessMembership.count({
            where: { businessId: membership.businessId, role: 'OWNER' },
          });
          if (ownerCount <= 1) {
            throw new PlatformUserConflictError(
              'This account is the last owner of a business and cannot be deactivated.'
            );
          }
        }
      }

      const user = await tx.user.update({
        where: { id: target.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.email !== undefined && input.email !== target.email
            ? { email: input.email, emailVerified: false }
            : {}),
          ...(input.active !== undefined
            ? { disabledAt: input.active ? null : new Date() }
            : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          disabledAt: true,
        },
      });

      if (input.active === false || (input.email !== undefined && input.email !== target.email)) {
        await tx.session.deleteMany({ where: { userId: target.id } });
      }

      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: input.active === undefined
            ? 'PLATFORM_USER_UPDATED'
            : input.active
              ? 'PLATFORM_USER_REACTIVATED'
              : 'PLATFORM_USER_DEACTIVATED',
          targetType: 'User',
          targetId: target.id,
          metadata: {
            ...(input.name !== undefined ? { nameChanged: true } : {}),
            ...(input.email !== undefined && input.email !== target.email
              ? { emailChanged: true }
              : {}),
            ...(input.active !== undefined ? { active: input.active } : {}),
          },
        },
      });

      return user;
    }, { isolationLevel: 'Serializable' });
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      (error.code === 'P2002' || error.code === 'P2034')
    ) {
      throw new PlatformUserConflictError(
        error.code === 'P2002'
          ? 'An account already uses this email address.'
          : 'Account state changed concurrently. Please retry.'
      );
    }
    throw error;
  }
}
