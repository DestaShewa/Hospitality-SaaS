import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { getPrismaClient } from '@/lib/db/prisma';
import type { CreateMenuInput, UpdateMenuInput, WeeklySchedule } from './menu-schemas';

export class MenuNotFoundError extends Error {
  readonly statusCode = 404;

  constructor(message = 'Menu not found.') {
    super(message);
    this.name = 'MenuNotFoundError';
  }
}

export class MenuConflictError extends Error {
  readonly statusCode = 409;

  constructor(message = 'A menu with that name already exists for this business.') {
    super(message);
    this.name = 'MenuConflictError';
  }
}

function slugify(value: string) {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  return slug || `menu-${randomUUID().slice(0, 8)}`;
}

async function insertMenuHours(
  tx: Prisma.TransactionClient,
  menuId: string,
  hours: WeeklySchedule
) {
  for (const entry of hours) {
    await tx.menuHours.create({
      data: {
        menuId,
        dayOfWeek: entry.dayOfWeek,
        opensAt: entry.isClosed ? null : entry.opensAt,
        closesAt: entry.isClosed ? null : entry.closesAt,
        isClosed: entry.isClosed,
      },
    });
  }
}

export function createDefaultMenu(
  tx: Prisma.TransactionClient,
  business: { id: string }
) {
  return tx.menu.create({
    data: {
      businessId: business.id,
      slug: 'main',
      nameEn: 'Main Menu',
      type: 'GENERAL',
      currency: 'ETB',
      isDefault: true,
      isActive: true,
      sortOrder: 0,
    },
  });
}

export async function listBusinessMenus(businessId: string) {
  const prisma = getPrismaClient();
  return prisma.menu.findMany({
    where: { businessId, isActive: true },
    include: { availability: { orderBy: { dayOfWeek: 'asc' } } },
    orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
}

export async function createMenu(
  businessId: string,
  userId: string,
  input: CreateMenuInput
) {
  const prisma = getPrismaClient();
  const menuSlug = slugify(input.nameEn);

  try {
    return await prisma.$transaction(async (tx) => {
      const sortOrder = await tx.menu.count({ where: { businessId } });
      const menu = await tx.menu.create({
        data: {
          businessId,
          slug: menuSlug,
          nameEn: input.nameEn,
          nameAm: input.nameAm,
          type: input.type,
          currency: input.currency,
          sortOrder,
        },
      });

      await insertMenuHours(tx, menu.id, input.availability);
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          businessId,
          action: 'BUSINESS_MENU_CREATED',
          targetType: 'Menu',
          targetId: menu.id,
          metadata: { nameEn: menu.nameEn, type: menu.type },
        },
      });

      return menu;
    });
  } catch (error) {
    if (isUniqueConflict(error)) throw new MenuConflictError();
    throw error;
  }
}

export async function updateMenu(
  businessId: string,
  menuId: string,
  userId: string,
  input: UpdateMenuInput
) {
  const prisma = getPrismaClient();
  const existing = await prisma.menu.findFirst({
    where: { id: menuId, businessId },
    select: { id: true },
  });
  if (!existing) throw new MenuNotFoundError();

  const { availability, ...data } = input;
  return prisma.$transaction(async (tx) => {
    const menu = await tx.menu.update({ where: { id: menuId }, data });
    if (data.currency) {
      await tx.menuItem.updateMany({
        where: { businessId, category: { menuId } },
        data: { currency: data.currency },
      });
    }
    if (availability) {
      await tx.menuHours.deleteMany({ where: { menuId } });
      await insertMenuHours(tx, menuId, availability);
    }
    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'BUSINESS_MENU_UPDATED',
        targetType: 'Menu',
        targetId: menuId,
        metadata: { updatedFields: Object.keys(input) },
      },
    });
    return menu;
  });
}

function isUniqueConflict(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}
