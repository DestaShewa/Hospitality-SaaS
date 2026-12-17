import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma, tx } = vi.hoisted(() => ({
  prisma: {
    menu: { findFirst: vi.fn() },
    menuCategory: { count: vi.fn() },
    $transaction: vi.fn(),
  },
  tx: {
    menuCategory: { create: vi.fn() },
    auditLog: { create: vi.fn() },
  },
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({ getPrismaClient: () => prisma }));

import {
  CategoryTemplateConflictError,
  createMenuCategoryStarterSet,
} from '@/modules/menu/category-templates-service';
import { CategoryForbiddenError } from '@/modules/menu/categories-service';

describe('menu category starter templates', () => {
  const businessId = '11111111-1111-4111-8111-111111111111';
  const menuId = '22222222-2222-4222-8222-222222222222';
  const userId = '33333333-3333-4333-8333-333333333333';

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.menu.findFirst.mockResolvedValue({
      id: menuId,
      business: { hospitalityType: 'CAFE' },
    });
    prisma.menuCategory.count.mockResolvedValue(0);
    prisma.$transaction.mockImplementation((callback) => callback(tx));
    tx.menuCategory.create.mockImplementation(({ data }) => Promise.resolve(data));
  });

  it('creates hospitality-specific starter categories and one audit event atomically', async () => {
    const categories = await createMenuCategoryStarterSet(
      businessId,
      menuId,
      userId,
      'OWNER'
    );

    expect(categories.map((category) => category.nameEn)).toContain('Iced Coffee');
    expect(tx.menuCategory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ businessId, menuId, nameEn: 'Hot Coffee', sortOrder: 0 }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorUserId: userId,
        businessId,
        action: 'MENU_CATEGORY_TEMPLATE_APPLIED',
        targetId: menuId,
      }),
    });
  });

  it('refuses to add starters to menus that already contain categories', async () => {
    prisma.menuCategory.count.mockResolvedValue(1);

    await expect(
      createMenuCategoryStarterSet(businessId, menuId, userId, 'OWNER')
    ).rejects.toBeInstanceOf(CategoryTemplateConflictError);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not allow staff to apply templates', async () => {
    await expect(
      createMenuCategoryStarterSet(businessId, menuId, userId, 'STAFF')
    ).rejects.toBeInstanceOf(CategoryForbiddenError);
    expect(prisma.menu.findFirst).not.toHaveBeenCalled();
  });
});
