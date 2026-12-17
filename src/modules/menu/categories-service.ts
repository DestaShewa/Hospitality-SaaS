import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import type { CreateCategoryInput, UpdateCategoryInput, ReorderCategoriesInput } from './categories-schemas';

export class CategoryForbiddenError extends Error {
  readonly statusCode = 403;
  constructor(message = 'You do not have permission to modify menu categories') {
    super(message);
    this.name = 'CategoryForbiddenError';
  }
}

export class CategoryConflictError extends Error {
  readonly statusCode = 409;
  constructor(message = 'A category with this English name already exists') {
    super(message);
    this.name = 'CategoryConflictError';
  }
}

export class CategoryNotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message = 'Menu category not found') {
    super(message);
    this.name = 'CategoryNotFoundError';
  }
}

export class CategoryMenuMismatchError extends Error {
  readonly statusCode = 400;
  constructor(message = 'Selected menu does not belong to this business') {
    super(message);
    this.name = 'CategoryMenuMismatchError';
  }
}

export async function listBusinessCategories(
  businessId: string,
  includeArchived = false,
  menuId?: string
) {
  const prisma = getPrismaClient();
  return prisma.menuCategory.findMany({
    where: {
      businessId,
      ...(menuId ? { menuId } : {}),
      ...(includeArchived ? {} : { archivedAt: null }),
    },
    include: {
      menu: { select: { nameEn: true, currency: true } },
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
}

export async function createCategory(
  businessId: string,
  userId: string,
  _userRole: string,
  input: CreateCategoryInput
) {
  const prisma = getPrismaClient();
  const menu = input.menuId
    ? await prisma.menu.findFirst({
        where: { id: input.menuId, businessId },
        select: { id: true },
      })
    : await prisma.menu.findFirst({
        where: { businessId, isDefault: true },
        select: { id: true },
      });

  if (!menu) throw new CategoryMenuMismatchError();

  // Check duplicate nameEn within active categories of the business
  const existing = await prisma.menuCategory.findFirst({
    where: {
      businessId,
      menuId: menu.id,
      archivedAt: null,
      nameEn: {
        equals: input.nameEn,
        mode: 'insensitive',
      },
    },
  });

  if (existing) {
    throw new CategoryConflictError(`A category named "${input.nameEn}" already exists.`);
  }

  // Determine next sortOrder
  const maxSort = await prisma.menuCategory.aggregate({
    where: { businessId, menuId: menu.id, archivedAt: null },
    _max: { sortOrder: true },
  });
  const nextSortOrder = (maxSort._max.sortOrder ?? -1) + 1;

  return prisma.$transaction(async (tx) => {
    const category = await tx.menuCategory.create({
      data: {
        businessId,
        menuId: menu.id,
        nameEn: input.nameEn,
        nameAm: input.nameAm,
        descriptionEn: input.descriptionEn,
        descriptionAm: input.descriptionAm,
        isActive: input.isActive ?? true,
        sortOrder: nextSortOrder,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_CATEGORY_CREATED',
        targetType: 'MenuCategory',
        targetId: category.id,
        metadata: { nameEn: category.nameEn },
      },
    });

    return category;
  });
}

export async function updateCategory(
  businessId: string,
  categoryId: string,
  userId: string,
  _userRole: string,
  input: UpdateCategoryInput
) {
  const prisma = getPrismaClient();
  const category = await prisma.menuCategory.findFirst({
    where: { id: categoryId, businessId },
  });

  if (!category) {
    throw new CategoryNotFoundError();
  }

  if (input.nameEn && input.nameEn !== category.nameEn) {
    const existing = await prisma.menuCategory.findFirst({
      where: {
        businessId,
        menuId: category.menuId,
        archivedAt: null,
        id: { not: categoryId },
        nameEn: {
          equals: input.nameEn,
          mode: 'insensitive',
        },
      },
    });

    if (existing) {
      throw new CategoryConflictError(`A category named "${input.nameEn}" already exists.`);
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.menuCategory.update({
      where: { id: categoryId },
      data: {
        ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
        ...(input.nameAm !== undefined ? { nameAm: input.nameAm } : {}),
        ...(input.descriptionEn !== undefined ? { descriptionEn: input.descriptionEn } : {}),
        ...(input.descriptionAm !== undefined ? { descriptionAm: input.descriptionAm } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_CATEGORY_UPDATED',
        targetType: 'MenuCategory',
        targetId: categoryId,
        metadata: { updatedFields: Object.keys(input) },
      },
    });

    return updated;
  });
}

export async function reorderCategories(
  businessId: string,
  userId: string,
  _userRole: string,
  items: ReorderCategoriesInput['items'],
  menuId?: string
) {
  const prisma = getPrismaClient();

  // Verify all categories belong to the business
  const categoryIds = items.map((i) => i.id);
  const found = await prisma.menuCategory.findMany({
    where: {
      id: { in: categoryIds },
      businessId,
      ...(menuId ? { menuId } : {}),
    },
    select: { id: true },
  });

  if (found.length !== categoryIds.length) {
    throw new CategoryForbiddenError('One or more categories do not belong to this business.');
  }

  return prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.menuCategory.update({
        where: { id: item.id },
        data: { sortOrder: item.sortOrder },
      });
    }

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_CATEGORIES_REORDERED',
        targetType: 'MenuCategory',
        targetId: businessId,
        metadata: { reorderedCount: items.length },
      },
    });

    return listBusinessCategories(businessId, false, menuId);
  });
}

export async function archiveCategory(
  businessId: string,
  categoryId: string,
  userId: string,
  _userRole: string
) {
  const prisma = getPrismaClient();
  const category = await prisma.menuCategory.findFirst({
    where: { id: categoryId, businessId },
  });

  if (!category) {
    throw new CategoryNotFoundError();
  }

  return prisma.$transaction(async (tx) => {
    const archived = await tx.menuCategory.update({
      where: { id: categoryId },
      data: {
        archivedAt: new Date(),
        isActive: false,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_CATEGORY_ARCHIVED',
        targetType: 'MenuCategory',
        targetId: categoryId,
        metadata: { nameEn: category.nameEn },
      },
    });

    return archived;
  });
}
