import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { hashPassword } from 'better-auth/crypto';
import { getPrismaClient } from '@/lib/db/prisma';
import { isUuid, ownerPasswordSchema } from './schemas';
import type {
  CreatePlatformUserInput,
  UpdatePlatformUserInput,
} from './user-management-schemas';

export class PlatformUserNotFoundError extends Error {}
export class PlatformUserForbiddenError extends Error {}
export class PlatformUserConflictError extends Error {}

function isPrismaCode(error: unknown, code: string): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === code
  );
}

export async function getPlatformUserManagementData() {
  const prisma = getPrismaClient();
  const [users, businesses] = await Promise.all([
    prisma.user.findMany({
      where: { isPlatformAdmin: false },
      orderBy: [{ deletedAt: 'asc' }, { disabledAt: 'asc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        disabledAt: true,
        deletedAt: true,
        createdAt: true,
        createdBy: { select: { id: true, name: true, email: true } },
        memberships: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            role: true,
            business: {
              select: { id: true, nameEn: true, businessType: true },
            },
          },
        },
      },
    }),
    prisma.business.findMany({
      where: { status: { not: 'SUSPENDED' } },
      orderBy: { nameEn: 'asc' },
      select: { id: true, nameEn: true, businessType: true },
    }),
  ]);
  return { users, businesses };
}

export async function createPlatformUser(
  input: CreatePlatformUserInput,
  actorId: string,
  hashPasswordFn: (password: string) => Promise<string> = hashPassword
) {
  const passwordCheck = ownerPasswordSchema.safeParse(input.password);
  if (!passwordCheck.success) {
    throw new PlatformUserConflictError(
      passwordCheck.error.issues[0]?.message ?? 'Initial password is invalid.'
    );
  }
  const passwordHash = await hashPasswordFn(passwordCheck.data);
  const prisma = getPrismaClient();

  try {
    return await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findFirst({
        where: { email: { equals: input.email, mode: 'insensitive' } },
        select: { id: true },
      });
      if (existingUser) {
        throw new PlatformUserConflictError('An account already uses this email address.');
      }

      const business = await tx.business.findFirst({
        where: { id: input.businessId, status: { not: 'SUSPENDED' } },
        select: { id: true },
      });
      if (!business) {
        throw new PlatformUserNotFoundError('Business not found or unavailable.');
      }

      const userId = randomUUID();
      const user = await tx.user.create({
        data: {
          id: userId,
          name: input.name,
          email: input.email,
          emailVerified: false,
          isPlatformAdmin: false,
          createdById: actorId,
        },
        select: {
          id: true,
          name: true,
          email: true,
          emailVerified: true,
          disabledAt: true,
          deletedAt: true,
          createdAt: true,
        },
      });
      await tx.account.create({
        data: {
          id: randomUUID(),
          accountId: user.id,
          providerId: 'credential',
          userId: user.id,
          password: passwordHash,
        },
      });
      await tx.businessMembership.create({
        data: {
          businessId: business.id,
          userId: user.id,
          role: input.role,
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          businessId: business.id,
          action: 'PLATFORM_USER_CREATED',
          targetType: 'User',
          targetId: user.id,
          metadata: { role: input.role },
        },
      });
      return user;
    });
  } catch (error) {
    if (error instanceof PlatformUserConflictError || error instanceof PlatformUserNotFoundError) {
      throw error;
    }
    if (isPrismaCode(error, 'P2002')) {
      throw new PlatformUserConflictError('An account already uses this email address.');
    }
    throw error;
  }
}

export async function addPlatformUserMembership(
  userId: string,
  actorId: string,
  businessId: string,
  role: CreatePlatformUserInput['role']
) {
  if (!isUuid(userId) || !isUuid(businessId)) {
    throw new PlatformUserNotFoundError('User or business not found.');
  }
  const prisma = getPrismaClient();
  try {
    return await prisma.$transaction(async (tx) => {
      const [user, business, existingMembership] = await Promise.all([
        tx.user.findFirst({
          where: { id: userId, isPlatformAdmin: false, deletedAt: null },
          select: { id: true },
        }),
        tx.business.findFirst({
          where: { id: businessId, status: { not: 'SUSPENDED' } },
          select: { id: true },
        }),
        tx.businessMembership.findUnique({
          where: { businessId_userId: { businessId, userId } },
          select: { id: true },
        }),
      ]);
      if (!user || !business) {
        throw new PlatformUserNotFoundError('User or business not found or unavailable.');
      }
      if (existingMembership) {
        throw new PlatformUserConflictError('This account already belongs to that business.');
      }

      const membership = await tx.businessMembership.create({
        data: { businessId, userId, role },
        select: { id: true, role: true, businessId: true },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          businessId,
          action: 'PLATFORM_USER_MEMBERSHIP_ADDED',
          targetType: 'BusinessMembership',
          targetId: membership.id,
          metadata: { userId, role },
        },
      });
      return membership;
    });
  } catch (error) {
    if (error instanceof PlatformUserConflictError || error instanceof PlatformUserNotFoundError) {
      throw error;
    }
    if (isPrismaCode(error, 'P2002')) {
      throw new PlatformUserConflictError('This account already belongs to that business.');
    }
    throw error;
  }
}

async function ensureAnotherActiveOwner(tx: Prisma.TransactionClient, userId: string) {
  const ownerMemberships = await tx.businessMembership.findMany({
    where: { userId, role: 'OWNER' },
    select: { businessId: true },
  });
  for (const membership of ownerMemberships) {
    const activeOwners = await tx.businessMembership.count({
      where: {
        businessId: membership.businessId,
        role: 'OWNER',
        userId: { not: userId },
        user: { disabledAt: null, deletedAt: null },
      },
    });
    if (activeOwners < 1) {
      throw new PlatformUserConflictError(
        'This account is the last active owner of a business and cannot be deactivated or archived.'
      );
    }
  }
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
    select: { id: true, email: true, deletedAt: true },
  });
  if (!target) throw new PlatformUserNotFoundError('User not found.');
  if (target.deletedAt) {
    throw new PlatformUserConflictError('Restore this archived account before editing it.');
  }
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
        await ensureAnotherActiveOwner(tx, userId);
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
          deletedAt: true,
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
    if (isPrismaCode(error, 'P2002') || isPrismaCode(error, 'P2034')) {
      throw new PlatformUserConflictError(
        isPrismaCode(error, 'P2002')
          ? 'An account already uses this email address.'
          : 'Account state changed concurrently. Please retry.'
      );
    }
    throw error;
  }
}

export async function archivePlatformUser(userId: string, actorId: string) {
  if (!isUuid(userId)) throw new PlatformUserNotFoundError('User not found.');
  const prisma = getPrismaClient();
  const target = await prisma.user.findFirst({
    where: { id: userId, isPlatformAdmin: false },
    select: { id: true, email: true, disabledAt: true, deletedAt: true },
  });
  if (!target) throw new PlatformUserNotFoundError('User not found.');
  if (target.deletedAt) throw new PlatformUserConflictError('This account is already archived.');

  try {
    return await prisma.$transaction(async (tx) => {
      await ensureAnotherActiveOwner(tx, userId);
      const now = new Date();
      const user = await tx.user.update({
        where: { id: userId },
        data: { deletedAt: now, disabledAt: target.disabledAt ?? now },
        select: { id: true, name: true, email: true, disabledAt: true, deletedAt: true },
      });
      await tx.session.deleteMany({ where: { userId } });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: 'PLATFORM_USER_ARCHIVED',
          targetType: 'User',
          targetId: userId,
          metadata: { recoverable: true },
        },
      });
      return user;
    }, { isolationLevel: 'Serializable' });
  } catch (error) {
    if (isPrismaCode(error, 'P2034')) {
      throw new PlatformUserConflictError('Account state changed concurrently. Please retry.');
    }
    throw error;
  }
}

export async function restorePlatformUser(userId: string, actorId: string) {
  if (!isUuid(userId)) throw new PlatformUserNotFoundError('User not found.');
  const prisma = getPrismaClient();
  const target = await prisma.user.findFirst({
    where: { id: userId, isPlatformAdmin: false, deletedAt: { not: null } },
    select: { id: true },
  });
  if (!target) throw new PlatformUserNotFoundError('Archived account not found.');

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: target.id },
      data: { deletedAt: null },
      select: { id: true, name: true, email: true, disabledAt: true, deletedAt: true },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        action: 'PLATFORM_USER_RESTORED',
        targetType: 'User',
        targetId: target.id,
        metadata: { remainsDeactivated: Boolean(user.disabledAt) },
      },
    });
    return user;
  });
}
