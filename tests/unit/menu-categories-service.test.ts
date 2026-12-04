import { describe, expect, it, vi, beforeEach } from 'vitest';

const findManyMock = vi.fn();
const findFirstMock = vi.fn();
const createMock = vi.fn();
const updateMock = vi.fn();
const aggregateMock = vi.fn();
const transactionMock = vi.fn();

vi.mock('server-only', () => ({}));

vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    menuCategory: {
      findMany: (args: unknown) => findManyMock(args),
      findFirst: (args: unknown) => findFirstMock(args),
      create: (args: unknown) => createMock(args),
      update: (args: unknown) => updateMock(args),
      aggregate: (args: unknown) => aggregateMock(args),
    },
    $transaction: (fn: (tx: unknown) => unknown) => transactionMock(fn),
  }),
}));

import {
  listBusinessCategories,
  createCategory,
  updateCategory,
  reorderCategories,
  archiveCategory,
  CategoryForbiddenError,
  CategoryConflictError,
  CategoryNotFoundError,
} from '@/modules/menu/categories-service';

describe('Menu Categories Service', () => {
  const businessId = '11111111-1111-4111-8111-111111111111';
  const otherBusinessId = '22222222-2222-4222-8222-222222222222';
  const userId = '33333333-3333-4333-8333-333333333333';
  const categoryId = '44444444-4444-4444-8444-444444444444';

  beforeEach(() => {
    findManyMock.mockReset();
    findFirstMock.mockReset();
    createMock.mockReset();
    updateMock.mockReset();
    aggregateMock.mockReset();
    transactionMock.mockReset();
  });

  describe('listBusinessCategories', () => {
    it('filters out archived categories by default', async () => {
      findManyMock.mockResolvedValue([]);
      await listBusinessCategories(businessId);

      expect(findManyMock).toHaveBeenCalledWith({
        where: {
          businessId,
          archivedAt: null,
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
    });

    it('includes archived categories when includeArchived is true', async () => {
      findManyMock.mockResolvedValue([]);
      await listBusinessCategories(businessId, true);

      expect(findManyMock).toHaveBeenCalledWith({
        where: {
          businessId,
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
    });
  });

  describe('createCategory', () => {
    it('rejects category creation by STAFF role', async () => {
      await expect(
        createCategory(businessId, userId, 'STAFF', {
          nameEn: 'Appetizers',
          isActive: true,
        })
      ).rejects.toThrow(CategoryForbiddenError);
    });

    it('rejects duplicate category name in the same business', async () => {
      findFirstMock.mockResolvedValue({ id: 'existing-id', nameEn: 'Appetizers' });

      await expect(
        createCategory(businessId, userId, 'OWNER', {
          nameEn: 'Appetizers',
          isActive: true,
        })
      ).rejects.toThrow(CategoryConflictError);
    });

    it('creates category with automatic sortOrder and audit log when authorized', async () => {
      findFirstMock.mockResolvedValue(null);
      aggregateMock.mockResolvedValue({ _max: { sortOrder: 2 } });

      const fakeCategory = {
        id: categoryId,
        businessId,
        nameEn: 'Desserts',
        nameAm: 'ጣፋጭ ምግቦች',
        sortOrder: 3,
        isActive: true,
      };

      const auditCreateMock = vi.fn().mockResolvedValue({});
      const categoryCreateMock = vi.fn().mockResolvedValue(fakeCategory);

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuCategory: { create: categoryCreateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      const result = await createCategory(businessId, userId, 'OWNER', {
        nameEn: 'Desserts',
        nameAm: 'ጣፋጭ ምግቦች',
        isActive: true,
      });

      expect(result).toEqual(fakeCategory);
      expect(categoryCreateMock).toHaveBeenCalledWith({
        data: {
          businessId,
          nameEn: 'Desserts',
          nameAm: 'ጣፋጭ ምግቦች',
          descriptionEn: undefined,
          descriptionAm: undefined,
          isActive: true,
          sortOrder: 3,
        },
      });
      expect(auditCreateMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          actorUserId: userId,
          businessId,
          action: 'MENU_CATEGORY_CREATED',
        }),
      });
    });
  });

  describe('updateCategory', () => {
    it('rejects updates by STAFF role', async () => {
      await expect(
        updateCategory(businessId, categoryId, userId, 'STAFF', { nameEn: 'New Name' })
      ).rejects.toThrow(CategoryForbiddenError);
    });

    it('throws CategoryNotFoundError if category belongs to another business (cross-business isolation)', async () => {
      findFirstMock.mockResolvedValue(null);

      await expect(
        updateCategory(businessId, categoryId, userId, 'OWNER', { nameEn: 'New Name' })
      ).rejects.toThrow(CategoryNotFoundError);
      expect(findFirstMock).toHaveBeenCalledWith({
        where: { id: categoryId, businessId },
      });
    });

    it('rejects renaming to a name already used by another category in the same business', async () => {
      findFirstMock
        .mockResolvedValueOnce({ id: categoryId, businessId, nameEn: 'Old Name' })
        .mockResolvedValueOnce({ id: 'other-cat', businessId, nameEn: 'Existing Name' });

      await expect(
        updateCategory(businessId, categoryId, userId, 'MANAGER', { nameEn: 'Existing Name' })
      ).rejects.toThrow(CategoryConflictError);
    });

    it('updates category successfully and records audit log', async () => {
      findFirstMock
        .mockResolvedValueOnce({ id: categoryId, businessId, nameEn: 'Beverages' })
        .mockResolvedValueOnce(null);

      const updatedCategory = {
        id: categoryId,
        businessId,
        nameEn: 'Cold Beverages',
        isActive: false,
      };

      const categoryUpdateMock = vi.fn().mockResolvedValue(updatedCategory);
      const auditCreateMock = vi.fn().mockResolvedValue({});

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuCategory: { update: categoryUpdateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      const result = await updateCategory(businessId, categoryId, userId, 'OWNER', {
        nameEn: 'Cold Beverages',
        isActive: false,
        isPublished: true,
      });

      expect(result).toEqual(updatedCategory);
      expect(categoryUpdateMock).toHaveBeenCalledWith({
        where: { id: categoryId },
        data: {
          nameEn: 'Cold Beverages',
          isActive: false,
          isPublished: true,
        },
      });
    });
  });

  describe('reorderCategories', () => {
    it('rejects reordering by STAFF', async () => {
      await expect(
        reorderCategories(businessId, userId, 'STAFF', [{ id: categoryId, sortOrder: 0 }])
      ).rejects.toThrow(CategoryForbiddenError);
    });

    it('rejects reordering if any category belongs to a different business', async () => {
      findManyMock.mockResolvedValue([{ id: categoryId }]); // only 1 found out of 2 requested

      await expect(
        reorderCategories(businessId, userId, 'OWNER', [
          { id: categoryId, sortOrder: 0 },
          { id: 'foreign-category', sortOrder: 1 },
        ])
      ).rejects.toThrow(CategoryForbiddenError);
    });

    it('updates sort orders inside a transaction and records audit log', async () => {
      findManyMock.mockResolvedValue([{ id: categoryId }]);

      const categoryUpdateMock = vi.fn().mockResolvedValue({});
      const auditCreateMock = vi.fn().mockResolvedValue({});

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuCategory: { update: categoryUpdateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      await reorderCategories(businessId, userId, 'OWNER', [{ id: categoryId, sortOrder: 5 }]);

      expect(categoryUpdateMock).toHaveBeenCalledWith({
        where: { id: categoryId },
        data: { sortOrder: 5 },
      });
      expect(auditCreateMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'MENU_CATEGORIES_REORDERED',
        }),
      });
    });
  });

  describe('archiveCategory', () => {
    it('rejects archiving by STAFF', async () => {
      await expect(archiveCategory(businessId, categoryId, userId, 'STAFF')).rejects.toThrow(
        CategoryForbiddenError
      );
    });

    it('throws CategoryNotFoundError when category does not belong to business', async () => {
      findFirstMock.mockResolvedValue(null);

      await expect(
        archiveCategory(otherBusinessId, categoryId, userId, 'OWNER')
      ).rejects.toThrow(CategoryNotFoundError);
    });

    it('soft archives category setting archivedAt and isActive to false', async () => {
      findFirstMock.mockResolvedValue({ id: categoryId, businessId, nameEn: 'Archived Category' });

      const categoryUpdateMock = vi.fn().mockResolvedValue({
        id: categoryId,
        businessId,
        archivedAt: new Date(),
        isActive: false,
      });
      const auditCreateMock = vi.fn().mockResolvedValue({});

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuCategory: { update: categoryUpdateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      const result = await archiveCategory(businessId, categoryId, userId, 'OWNER');

      expect(result.isActive).toBe(false);
      expect(categoryUpdateMock).toHaveBeenCalledWith({
        where: { id: categoryId },
        data: {
          archivedAt: expect.any(Date),
          isActive: false,
        },
      });
      expect(auditCreateMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'MENU_CATEGORY_ARCHIVED',
        }),
      });
    });
  });
});
