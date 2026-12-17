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
    menuItem: {
      findMany: (args: unknown) => findManyMock(args),
      findFirst: (args: unknown) => findFirstMock(args),
      create: (args: unknown) => createMock(args),
      update: (args: unknown) => updateMock(args),
      aggregate: (args: unknown) => aggregateMock(args),
    },
    menuCategory: {
      findFirst: (args: unknown) => findFirstMock(args),
    },
    $transaction: (fn: (tx: unknown) => unknown) => transactionMock(fn),
  }),
}));

import {
  listBusinessMenuItems,
  getMenuItem,
  createMenuItem,
  updateMenuItem,
  toggleMenuItemAvailability,
  reorderMenuItems,
  archiveMenuItem,
  MenuItemForbiddenError,
  MenuItemNotFoundError,
  MenuItemCategoryMismatchError,
} from '@/modules/menu/items-service';

describe('Menu Items Service', () => {
  const businessId = '11111111-1111-4111-8111-111111111111';
  const otherBusinessId = '22222222-2222-4222-8222-222222222222';
  const categoryId = '33333333-3333-4333-8333-333333333333';
  const otherCategoryId = '44444444-4444-4444-8444-444444444444';
  const itemId = '55555555-5555-4555-8555-555555555555';
  const userId = '66666666-6666-4666-8666-666666666666';

  beforeEach(() => {
    findManyMock.mockReset();
    findFirstMock.mockReset();
    createMock.mockReset();
    updateMock.mockReset();
    aggregateMock.mockReset();
    transactionMock.mockReset();
  });

  describe('listBusinessMenuItems', () => {
    it('scopes query to businessId and filters out archived items by default', async () => {
      findManyMock.mockResolvedValue([]);
      await listBusinessMenuItems(businessId);

      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            businessId,
            archivedAt: null,
          },
        })
      );
    });

    it('filters by categoryId when provided', async () => {
      findManyMock.mockResolvedValue([]);
      await listBusinessMenuItems(businessId, { categoryId });

      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            businessId,
            categoryId,
            archivedAt: null,
          },
        })
      );
    });

    it('includes archived items when includeArchived is true', async () => {
      findManyMock.mockResolvedValue([]);
      await listBusinessMenuItems(businessId, { includeArchived: true });

      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            businessId,
          },
        })
      );
    });
  });

  describe('getMenuItem', () => {
    it('scopes retrieval strictly to businessId', async () => {
      findFirstMock.mockResolvedValue(null);
      await getMenuItem(businessId, itemId);

      expect(findFirstMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: itemId,
            businessId,
          },
        })
      );
    });
  });

  describe('createMenuItem', () => {
    it('rejects assignment to a category that does not belong to the business (cross-business isolation)', async () => {
      findFirstMock.mockResolvedValue(null); // Category not found under businessId

      await expect(
        createMenuItem(businessId, userId, 'OWNER', {
          categoryId: otherCategoryId,
          nameEn: 'Kitfo',
          price: '300.00',
          isAvailable: true,
        })
      ).rejects.toThrow(MenuItemCategoryMismatchError);

      expect(findFirstMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: otherCategoryId,
            businessId,
            archivedAt: null,
          },
        })
      );
    });

    it('creates menu item with automatic sortOrder within category and records audit log', async () => {
      findFirstMock.mockResolvedValue({
        id: categoryId,
        businessId,
        nameEn: 'Main Course',
        menu: { currency: 'USD' },
      });
      aggregateMock.mockResolvedValue({ _max: { sortOrder: 4 } });

      const fakeItem = {
        id: itemId,
        businessId,
        categoryId,
        nameEn: 'Shiro',
        price: '150.00',
        currency: 'USD',
        sortOrder: 5,
        isAvailable: true,
      };

      const itemCreateMock = vi.fn().mockResolvedValue(fakeItem);
      const auditCreateMock = vi.fn().mockResolvedValue({});

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuItem: { create: itemCreateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      const result = await createMenuItem(businessId, userId, 'STAFF', {
        categoryId,
        nameEn: 'Shiro',
        price: '150.00',
        ingredientsEn: 'Chickpea flour and berbere',
        dietaryTags: ['VEGAN'],
        allergens: ['SESAME'],
        isChefRecommended: true,
        specialPrice: '125.00',
        optionGroups: [{
          nameEn: 'Spice level',
          selection: 'SINGLE',
          isRequired: false,
          minSelections: 0,
          maxSelections: 1,
          options: [
            { nameEn: 'Mild', priceDelta: '0' },
            { nameEn: 'Hot', priceDelta: '0' },
          ],
        }],
        isAvailable: true,
      });

      expect(result).toEqual(fakeItem);
      expect(itemCreateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            businessId,
            categoryId,
            nameEn: 'Shiro',
            price: '150.00',
            ingredientsEn: 'Chickpea flour and berbere',
            dietaryTags: ['VEGAN'],
            allergens: ['SESAME'],
            isChefRecommended: true,
            specialPrice: '125.00',
            optionGroups: {
              create: [
                expect.objectContaining({
                  nameEn: 'Spice level',
                  options: {
                    create: [
                      expect.objectContaining({ nameEn: 'Mild', priceDelta: '0' }),
                      expect.objectContaining({ nameEn: 'Hot', priceDelta: '0' }),
                    ],
                  },
                }),
              ],
            },
            sortOrder: 5,
          }),
        })
      );
      expect(auditCreateMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          actorUserId: userId,
          businessId,
          action: 'MENU_ITEM_CREATED',
        }),
      });
    });
  });

  describe('updateMenuItem', () => {
    it('allows STAFF to toggle isAvailable via updateMenuItem', async () => {
      findFirstMock.mockResolvedValue({ id: itemId, businessId, isAvailable: true });

      const itemUpdateMock = vi.fn().mockResolvedValue({ id: itemId, isAvailable: false });
      const auditCreateMock = vi.fn().mockResolvedValue({});

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuItem: { update: itemUpdateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      const res = await updateMenuItem(businessId, itemId, userId, 'STAFF', {
        isAvailable: false,
      });

      expect(res.isAvailable).toBe(false);
      expect(itemUpdateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: itemId },
          data: { isAvailable: false },
        })
      );
    });

    it('throws MenuItemNotFoundError if item does not belong to business (cross-business isolation)', async () => {
      findFirstMock.mockResolvedValue(null);

      await expect(
        updateMenuItem(businessId, itemId, userId, 'OWNER', { nameEn: 'New Name' })
      ).rejects.toThrow(MenuItemNotFoundError);
    });

    it('does not allow a regular price change to exceed an existing special price', async () => {
      findFirstMock.mockResolvedValue({
        id: itemId,
        businessId,
        categoryId,
        price: '100',
        specialPrice: '90',
        availableFrom: null,
        availableUntil: null,
      });

      await expect(
        updateMenuItem(businessId, itemId, userId, 'OWNER', { price: '80' })
      ).rejects.toThrow('A special price cannot be higher than the regular price.');
      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('rejects moving item to a foreign category belonging to another business', async () => {
      findFirstMock
        .mockResolvedValueOnce({ id: itemId, businessId, categoryId }) // existing item
        .mockResolvedValueOnce(null); // foreign category check under businessId returns null

      await expect(
        updateMenuItem(businessId, itemId, userId, 'OWNER', {
          categoryId: otherCategoryId,
        })
      ).rejects.toThrow(MenuItemCategoryMismatchError);
    });

    it('successfully updates item and records audit log', async () => {
      findFirstMock.mockResolvedValueOnce({ id: itemId, businessId, categoryId });

      const updatedItem = { id: itemId, nameEn: 'Updated Tibs', price: '250.00' };
      const itemUpdateMock = vi.fn().mockResolvedValue(updatedItem);
      const auditCreateMock = vi.fn().mockResolvedValue({});

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuItem: { update: itemUpdateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      const res = await updateMenuItem(businessId, itemId, userId, 'STAFF', {
        nameEn: 'Updated Tibs',
        price: '250.00',
        isPublished: true,
      });

      expect(res).toEqual(updatedItem);
      expect(itemUpdateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isPublished: true }),
        })
      );
      expect(auditCreateMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'MENU_ITEM_UPDATED',
        }),
      });
    });
  });

  describe('toggleMenuItemAvailability', () => {
    it('allows quick availability update for any authorized business member', async () => {
      findFirstMock.mockResolvedValue({ id: itemId, businessId, isAvailable: true });

      const itemUpdateMock = vi.fn().mockResolvedValue({ id: itemId, isAvailable: false });
      const auditCreateMock = vi.fn().mockResolvedValue({});

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuItem: { update: itemUpdateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      const res = await toggleMenuItemAvailability(businessId, itemId, userId, false);

      expect(res.isAvailable).toBe(false);
      expect(itemUpdateMock).toHaveBeenCalledWith({
        where: { id: itemId },
        data: { isAvailable: false },
      });
      expect(auditCreateMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'MENU_ITEM_AVAILABILITY_TOGGLED',
        }),
      });
    });

    it('throws MenuItemNotFoundError if item does not exist or belongs to another business', async () => {
      findFirstMock.mockResolvedValue(null);

      await expect(
        toggleMenuItemAvailability(otherBusinessId, itemId, userId, true)
      ).rejects.toThrow(MenuItemNotFoundError);
    });
  });

  describe('reorderMenuItems', () => {
    it('rejects reordering if category does not belong to business', async () => {
      findFirstMock.mockResolvedValue(null);

      await expect(
        reorderMenuItems(businessId, otherCategoryId, userId, 'OWNER', [{ id: itemId, sortOrder: 0 }])
      ).rejects.toThrow(MenuItemCategoryMismatchError);
    });

    it('rejects reordering if any item does not belong to the business and category', async () => {
      findFirstMock.mockResolvedValue({ id: categoryId, businessId });
      findManyMock.mockResolvedValue([{ id: itemId }]); // Only 1 found out of 2 requested

      await expect(
        reorderMenuItems(businessId, categoryId, userId, 'OWNER', [
          { id: itemId, sortOrder: 0 },
          { id: 'foreign-item', sortOrder: 1 },
        ])
      ).rejects.toThrow(MenuItemForbiddenError);
    });

    it('updates sort orders inside a transaction and records audit log', async () => {
      findFirstMock.mockResolvedValue({ id: categoryId, businessId });
      findManyMock.mockResolvedValue([{ id: itemId }]);

      const itemUpdateMock = vi.fn().mockResolvedValue({});
      const auditCreateMock = vi.fn().mockResolvedValue({});

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuItem: { update: itemUpdateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      await reorderMenuItems(businessId, categoryId, userId, 'STAFF', [
        { id: itemId, sortOrder: 3 },
      ]);

      expect(itemUpdateMock).toHaveBeenCalledWith({
        where: { id: itemId },
        data: { sortOrder: 3 },
      });
      expect(auditCreateMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'MENU_ITEMS_REORDERED',
        }),
      });
    });
  });

  describe('archiveMenuItem', () => {
    it('throws MenuItemNotFoundError if item does not belong to business', async () => {
      findFirstMock.mockResolvedValue(null);

      await expect(archiveMenuItem(otherBusinessId, itemId, userId, 'OWNER')).rejects.toThrow(
        MenuItemNotFoundError
      );
    });

    it('soft archives item setting archivedAt and isAvailable to false without deleting row', async () => {
      findFirstMock.mockResolvedValue({ id: itemId, businessId, nameEn: 'Tea' });

      const itemUpdateMock = vi.fn().mockResolvedValue({
        id: itemId,
        archivedAt: new Date(),
        isAvailable: false,
      });
      const auditCreateMock = vi.fn().mockResolvedValue({});

      transactionMock.mockImplementation(async (callback) => {
        return callback({
          menuItem: { update: itemUpdateMock },
          auditLog: { create: auditCreateMock },
        });
      });

      const res = await archiveMenuItem(businessId, itemId, userId, 'STAFF');

      expect(res.isAvailable).toBe(false);
      expect(itemUpdateMock).toHaveBeenCalledWith({
        where: { id: itemId },
        data: {
          archivedAt: expect.any(Date),
          isAvailable: false,
        },
      });
      expect(auditCreateMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'MENU_ITEM_ARCHIVED',
        }),
      });
    });
  });
});
