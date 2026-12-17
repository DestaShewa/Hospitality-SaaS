import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import type {
  CreateMenuItemInput,
  UpdateMenuItemInput,
  ReorderMenuItemsInput,
} from './items-schemas';

function includeOptionGroups() {
  return {
    optionGroups: {
      include: { options: { orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }] } },
      orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
    },
  };
}

function optionGroupsCreateData(
  groups: NonNullable<CreateMenuItemInput['optionGroups']> | undefined
) {
  return (groups ?? []).map((group, groupIndex) => ({
    nameEn: group.nameEn,
    nameAm: group.nameAm,
    selection: group.selection,
    isRequired: group.isRequired,
    minSelections: group.minSelections,
    maxSelections: group.maxSelections,
    sortOrder: groupIndex,
    options: {
      create: group.options.map((option, optionIndex) => ({
        nameEn: option.nameEn,
        nameAm: option.nameAm,
        priceDelta: option.priceDelta,
        isAvailable: option.isAvailable,
        sortOrder: optionIndex,
      })),
    },
  }));
}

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
      ...includeOptionGroups(),
      category: {
        select: {
          id: true,
          nameEn: true,
          nameAm: true,
          sortOrder: true,
          menu: {
            select: { nameEn: true },
          },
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
      ...includeOptionGroups(),
      category: {
        select: {
          id: true,
          nameEn: true,
          nameAm: true,
          menu: { select: { nameEn: true } },
        },
      },
    },
  });
}

export async function createMenuItem(
  businessId: string,
  userId: string,
  _userRole: string,
  input: CreateMenuItemInput
) {
  const prisma = getPrismaClient();

  // Verify category belongs to current business and is active/non-archived
  const category = await prisma.menuCategory.findFirst({
    where: {
      id: input.categoryId,
      businessId,
      archivedAt: null,
    },
    select: {
      id: true,
      menu: { select: { currency: true } },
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
        ingredientsEn: input.ingredientsEn,
        ingredientsAm: input.ingredientsAm,
        price: input.price,
        currency: category.menu.currency,
        imageUrl: input.imageUrl,
        dietaryTags: input.dietaryTags,
        allergens: input.allergens,
        isChefRecommended: input.isChefRecommended,
        specialLabelEn: input.specialLabelEn,
        specialLabelAm: input.specialLabelAm,
        specialPrice: input.specialPrice ?? null,
        availableFrom: input.availableFrom ? new Date(input.availableFrom) : null,
        availableUntil: input.availableUntil ? new Date(input.availableUntil) : null,
        isAvailable: input.isAvailable ?? true,
        sortOrder: nextSortOrder,
        optionGroups: { create: optionGroupsCreateData(input.optionGroups) },
      },
      include: {
        ...includeOptionGroups(),
        category: {
          select: {
            id: true,
            nameEn: true,
            nameAm: true,
            menu: { select: { nameEn: true } },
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
  _userRole: string,
  input: UpdateMenuItemInput
) {
  const prisma = getPrismaClient();
  const currentItem = await prisma.menuItem.findFirst({
    where: { id: itemId, businessId },
  });

  if (!currentItem) {
    throw new MenuItemNotFoundError();
  }

  // If changing category, verify target category belongs to business and is active
  let targetCurrency: string | undefined;
  if (input.categoryId && input.categoryId !== currentItem.categoryId) {
    const targetCategory = await prisma.menuCategory.findFirst({
      where: {
        id: input.categoryId,
        businessId,
        archivedAt: null,
      },
      select: {
        id: true,
        menu: { select: { currency: true } },
      },
    });

    if (!targetCategory) {
      throw new MenuItemCategoryMismatchError();
    }
    targetCurrency = targetCategory.menu.currency;
  }

  const { optionGroups, ...itemInput } = input;
  const nextAvailableFrom = input.availableFrom === undefined
    ? currentItem.availableFrom
    : input.availableFrom === null ? null : new Date(input.availableFrom);
  const nextAvailableUntil = input.availableUntil === undefined
    ? currentItem.availableUntil
    : input.availableUntil === null ? null : new Date(input.availableUntil);
  if (
    nextAvailableFrom &&
    nextAvailableUntil &&
    nextAvailableFrom.getTime() >= nextAvailableUntil.getTime()
  ) {
    throw new Error('The end time must be after the start time.');
  }
  const nextPrice = input.price === undefined ? Number(currentItem.price) : Number(input.price);
  const nextSpecialPrice = input.specialPrice === undefined
    ? currentItem.specialPrice
    : input.specialPrice;
  if (nextSpecialPrice !== null && nextSpecialPrice !== undefined && Number(nextSpecialPrice) > nextPrice) {
    throw new Error('A special price cannot be higher than the regular price.');
  }

  return prisma.$transaction(async (tx) => {
    if (optionGroups !== undefined) {
      await tx.menuItemOptionGroup.deleteMany({ where: { menuItemId: itemId } });
    }
    const updated = await tx.menuItem.update({
      where: { id: itemId },
      data: {
        ...(itemInput.categoryId !== undefined ? { categoryId: itemInput.categoryId } : {}),
        ...(itemInput.nameEn !== undefined ? { nameEn: itemInput.nameEn } : {}),
        ...(itemInput.nameAm !== undefined ? { nameAm: itemInput.nameAm } : {}),
        ...(itemInput.descriptionEn !== undefined ? { descriptionEn: itemInput.descriptionEn } : {}),
        ...(itemInput.descriptionAm !== undefined ? { descriptionAm: itemInput.descriptionAm } : {}),
        ...(itemInput.ingredientsEn !== undefined ? { ingredientsEn: itemInput.ingredientsEn } : {}),
        ...(itemInput.ingredientsAm !== undefined ? { ingredientsAm: itemInput.ingredientsAm } : {}),
        ...(itemInput.dietaryTags !== undefined ? { dietaryTags: itemInput.dietaryTags } : {}),
        ...(itemInput.allergens !== undefined ? { allergens: itemInput.allergens } : {}),
        ...(itemInput.isChefRecommended !== undefined ? { isChefRecommended: itemInput.isChefRecommended } : {}),
        ...(itemInput.specialLabelEn !== undefined ? { specialLabelEn: itemInput.specialLabelEn } : {}),
        ...(itemInput.specialLabelAm !== undefined ? { specialLabelAm: itemInput.specialLabelAm } : {}),
        ...(itemInput.specialPrice !== undefined ? { specialPrice: itemInput.specialPrice } : {}),
        ...(itemInput.availableFrom !== undefined ? {
          availableFrom: itemInput.availableFrom ? new Date(itemInput.availableFrom) : null,
        } : {}),
        ...(itemInput.availableUntil !== undefined ? {
          availableUntil: itemInput.availableUntil ? new Date(itemInput.availableUntil) : null,
        } : {}),
        ...(itemInput.price !== undefined ? { price: itemInput.price } : {}),
        ...(targetCurrency ? { currency: targetCurrency } : {}),
        ...(itemInput.imageUrl !== undefined ? { imageUrl: itemInput.imageUrl } : {}),
        ...(itemInput.isAvailable !== undefined ? { isAvailable: itemInput.isAvailable } : {}),
        ...(itemInput.isPublished !== undefined ? { isPublished: itemInput.isPublished } : {}),
        ...(optionGroups !== undefined
          ? { optionGroups: { create: optionGroupsCreateData(optionGroups) } }
          : {}),
      },
      include: {
        ...includeOptionGroups(),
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
  _userRole: string,
  items: ReorderMenuItemsInput['items']
) {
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
  _userRole: string
) {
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
