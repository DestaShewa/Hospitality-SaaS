import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import { categoryStarterTemplates } from './category-templates';
import { CategoryForbiddenError } from './categories-service';

export class CategoryTemplateNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super('Menu not found for this business.');
    this.name = 'CategoryTemplateNotFoundError';
  }
}

export class CategoryTemplateConflictError extends Error {
  readonly statusCode = 409;

  constructor() {
    super('Starter categories can only be applied to an empty menu.');
    this.name = 'CategoryTemplateConflictError';
  }
}

export async function createMenuCategoryStarterSet(
  businessId: string,
  menuId: string,
  userId: string,
  _userRole: string
) {
  const prisma = getPrismaClient();
  const menu = await prisma.menu.findFirst({
    where: { id: menuId, businessId, isActive: true },
    select: { id: true, business: { select: { hospitalityType: true } } },
  });
  if (!menu) throw new CategoryTemplateNotFoundError();

  const existingCount = await prisma.menuCategory.count({
    where: { businessId, menuId, archivedAt: null },
  });
  if (existingCount > 0) throw new CategoryTemplateConflictError();

  const hospitalityType = menu.business.hospitalityType;
  const categoryNames = categoryStarterTemplates[hospitalityType];

  return prisma.$transaction(async (tx) => {
    const categories = await Promise.all(categoryNames.map((nameEn, sortOrder) => (
      tx.menuCategory.create({
        data: {
          businessId,
          menuId,
          nameEn,
          sortOrder,
        },
      })
    )));

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'MENU_CATEGORY_TEMPLATE_APPLIED',
        targetType: 'Menu',
        targetId: menuId,
        metadata: { hospitalityType, categoryCount: categories.length },
      },
    });

    return categories;
  });
}
