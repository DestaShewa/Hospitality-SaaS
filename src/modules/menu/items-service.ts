import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import type {
  CreateMenuItemInput,
  UpdateMenuItemInput,
  ReorderMenuItemsInput,
} from './items-schemas';

export class MenuItemForbiddenError extends Error {
  readonly statusCode = 403;
  constructor(message = 'You do not have permission to manage menu items') {
    super(message);
    this.name = 'MenuItemForbiddenError';
  }
}

export class MenuItemNotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message = 'Menu item not found') {
    super(message);
    this.name = 'MenuItemNotFoundError';
  }
}

export class MenuItemCategoryMismatchError extends Error {
  readonly statusCode = 400;
  constructor(message = 'Selected category does not exist or does not belong to this business') {
    super(message);
    this.name = 'MenuItemCategoryMismatchError';
  }
}

export async function listBusinessMenuItems(
  businessId: string,
  options?: { categoryId?: string; includeArchived?: boolean }
) {
  const prisma = getPrismaClient();
  return prisma.menuItem.findMany({
    where: {
      businessId,
      ...(options?.categoryId ? { categoryId: options.categoryId } : {}),
      ...(options?.includeArchived ? {} : { archivedAt: null }),
    },
    include: {
      category: {
        select: {
          id: true,
          nameEn: true,
          nameAm: true,
          sortOrder: true,
        },
      },
    },
    orderBy: [
      { category: { sortOrder: 'asc' } },
      { sortOrder: 'asc' },
      { createdAt: 'asc' },
    ],
  });
}

export async function getMenuItem(businessId: string, itemId: string) {
  const prisma = getPrismaClient();
  return prisma.menuItem.findFirst({
    where: {
      id: itemId,
      businessId,
    },
    include: {
      category: {
        select: {
          id: true,
          nameEn: true,
          nameAm: true,
        },
      },
    },
  });
}

export async function createMenuItem(
  businessId: string,
  userId: string,
  userRole: string,
  input: CreateMenuItemInput
) {
  if (userRole === 'STAFF') {
    throw new MenuItemForbiddenError('Staff members cannot create menu items.');
  }

  const prisma = getPrismaClient();

  // Verify category belongs to current business and is active/non-archived
  const category = await prisma.menuCategory.findFirst({
    where: {
      id: input.categoryId,
      businessId,
      archivedAt: null,
    },
  });

  if (!category) {
    throw new MenuItemCategoryMismatchError();
  }

  // Calculate next sortOrder within the category
  const maxSort = await prisma.menuItem.aggregate({
    where: {
      businessId,
      categoryId: input.categoryId,
      archivedAt: null,
    },
    _max: { sortOrder: true },
  });
  const nextSortOrder = (maxSort._max.sortOrder ?? -1) + 1;

  return prisma.$transaction(async (tx) => {
    const item = await tx.menuItem.create({
      data: {
        businessId,
        categoryId: input.categoryId,
        nameEn: input.nameEn,
        nameAm: input.nameAm,
        descriptionEn: input.descriptionEn,
        descriptionAm: input.descriptionAm,
        price: input.price,
        currency: 'ETB',
        imageUrl: input.imageUrl,
        isAvailable: input.isAvailable ?? true,
        sortOrder: nextSortOrder,
      },
      include: {
        category: {
          select: {
            id: true,
            nameEn: true,
            nameAm: true,
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_ITEM_CREATED',
        targetType: 'MenuItem',
        targetId: item.id,
        metadata: {
          nameEn: item.nameEn,
          categoryId: item.categoryId,
          price: input.price,
        },
      },
    });

    return item;
  });
}

export async function updateMenuItem(
  businessId: string,
  itemId: string,
  userId: string,
  userRole: string,
  input: UpdateMenuItemInput
) {
  const prisma = getPrismaClient();
  const currentItem = await prisma.menuItem.findFirst({
    where: { id: itemId, businessId },
  });

  if (!currentItem) {
    throw new MenuItemNotFoundError();
  }

  // Staff can only toggle availability; other changes require OWNER or MANAGER
  if (userRole === 'STAFF') {
    const modifiedKeys = Object.keys(input).filter(
      (k) => input[k as keyof UpdateMenuItemInput] !== undefined
    );
    const hasNonAvailabilityKeys = modifiedKeys.some((k) => k !== 'isAvailable');
    if (hasNonAvailabilityKeys) {
      throw new MenuItemForbiddenError('Staff members can only toggle item availability.');
    }
  }

  // If changing category, verify target category belongs to business and is active
  if (input.categoryId && input.categoryId !== currentItem.categoryId) {
    const targetCategory = await prisma.menuCategory.findFirst({
      where: {
        id: input.categoryId,
        businessId,
        archivedAt: null,
      },
    });

    if (!targetCategory) {
      throw new MenuItemCategoryMismatchError();
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.menuItem.update({
      where: { id: itemId },
      data: {
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
        ...(input.nameAm !== undefined ? { nameAm: input.nameAm } : {}),
        ...(input.descriptionEn !== undefined ? { descriptionEn: input.descriptionEn } : {}),
        ...(input.descriptionAm !== undefined ? { descriptionAm: input.descriptionAm } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
        ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
      },
      include: {
        category: {
          select: {
            id: true,
            nameEn: true,
            nameAm: true,
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_ITEM_UPDATED',
        targetType: 'MenuItem',
        targetId: itemId,
        metadata: {
          updatedFields: Object.keys(input),
        },
      },
    });

    return updated;
  });
}

export async function toggleMenuItemAvailability(
  businessId: string,
  itemId: string,
  userId: string,
  isAvailable: boolean
) {
  const prisma = getPrismaClient();
  const currentItem = await prisma.menuItem.findFirst({
    where: { id: itemId, businessId },
  });

  if (!currentItem) {
    throw new MenuItemNotFoundError();
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.menuItem.update({
      where: { id: itemId },
      data: { isAvailable },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_ITEM_AVAILABILITY_TOGGLED',
        targetType: 'MenuItem',
        targetId: itemId,
        metadata: { isAvailable },
      },
    });

    return updated;
  });
}

export async function reorderMenuItems(
  businessId: string,
  categoryId: string,
  userId: string,
  userRole: string,
  items: ReorderMenuItemsInput['items']
) {
  if (userRole === 'STAFF') {
    throw new MenuItemForbiddenError('Staff members cannot reorder menu items.');
  }

  const prisma = getPrismaClient();

  // Verify category belongs to business
  const category = await prisma.menuCategory.findFirst({
    where: { id: categoryId, businessId },
  });
  if (!category) {
    throw new MenuItemCategoryMismatchError();
  }

  // Verify all item IDs belong to this business and category
  const itemIds = items.map((i) => i.id);
  const found = await prisma.menuItem.findMany({
    where: {
      id: { in: itemIds },
      businessId,
      categoryId,
    },
    select: { id: true },
  });

  if (found.length !== itemIds.length) {
    throw new MenuItemForbiddenError(
      'One or more items do not belong to this business and category.'
    );
  }

  return prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.menuItem.update({
        where: { id: item.id },
        data: { sortOrder: item.sortOrder },
      });
    }

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_ITEMS_REORDERED',
        targetType: 'MenuItem',
        targetId: categoryId,
        metadata: { reorderedCount: items.length },
      },
    });

    return listBusinessMenuItems(businessId, { categoryId, includeArchived: false });
  });
}

export async function archiveMenuItem(
  businessId: string,
  itemId: string,
  userId: string,
  userRole: string
) {
  if (userRole === 'STAFF') {
    throw new MenuItemForbiddenError('Staff members cannot archive menu items.');
  }

  const prisma = getPrismaClient();
  const item = await prisma.menuItem.findFirst({
    where: { id: itemId, businessId },
  });

  if (!item) {
    throw new MenuItemNotFoundError();
  }

  return prisma.$transaction(async (tx) => {
    const archived = await tx.menuItem.update({
      where: { id: itemId },
      data: {
        archivedAt: new Date(),
        isAvailable: false,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_ITEM_ARCHIVED',
        targetType: 'MenuItem',
        targetId: itemId,
        metadata: { nameEn: item.nameEn },
      },
    });

    return archived;
  });
}
