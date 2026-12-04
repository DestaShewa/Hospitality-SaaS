import { describe, expect, it } from 'vitest';
import {
  createMenuItemSchema,
  updateMenuItemSchema,
  toggleItemAvailabilitySchema,
  reorderMenuItemsSchema,
  priceSchema,
} from '@/modules/menu/items-schemas';

describe('Menu Items Zod Schemas', () => {
  const validCategoryId = '11111111-1111-4111-8111-111111111111';

  describe('priceSchema', () => {
    it('accepts valid decimal price amounts as number or string', () => {
      expect(priceSchema.parse(150)).toBe('150');
      expect(priceSchema.parse(150.5)).toBe('150.5');
      expect(priceSchema.parse('150.75')).toBe('150.75');
      expect(priceSchema.parse('0')).toBe('0');
      expect(priceSchema.parse('0.00')).toBe('0.00');
    });

    it('rejects negative prices', () => {
      expect(priceSchema.safeParse(-10).success).toBe(false);
      expect(priceSchema.safeParse('-5.00').success).toBe(false);
    });

    it('rejects prices with more than 2 decimal places to preserve monetary precision', () => {
      expect(priceSchema.safeParse(12.345).success).toBe(false);
      expect(priceSchema.safeParse('99.999').success).toBe(false);
    });

    it('rejects invalid non-numeric strings', () => {
      expect(priceSchema.safeParse('abc').success).toBe(false);
      expect(priceSchema.safeParse('$15.00').success).toBe(false);
    });
  });

  describe('createMenuItemSchema', () => {
    it('accepts valid bilingual menu item creation input', () => {
      const parsed = createMenuItemSchema.parse({
        categoryId: validCategoryId,
        nameEn: 'Tibs Firfir',
        nameAm: 'ጥብስ ፍርፍር',
        descriptionEn: 'Spiced shredded injera with tender beef tibs',
        descriptionAm: '',
        price: '180.00',
        imageUrl: 'https://example.com/firfir.jpg',
        isAvailable: true,
      });

      expect(parsed.categoryId).toBe(validCategoryId);
      expect(parsed.nameEn).toBe('Tibs Firfir');
      expect(parsed.nameAm).toBe('ጥብስ ፍርፍር');
      expect(parsed.descriptionEn).toBe('Spiced shredded injera with tender beef tibs');
      expect(parsed.descriptionAm).toBeNull();
      expect(parsed.price).toBe('180.00');
      expect(parsed.imageUrl).toBe('https://example.com/firfir.jpg');
      expect(parsed.isAvailable).toBe(true);
    });

    it('rejects missing or empty English item name', () => {
      const result = createMenuItemSchema.safeParse({
        categoryId: validCategoryId,
        nameEn: '',
        price: '100.00',
      });
      expect(result.success).toBe(false);
    });

    it('rejects invalid category UUID', () => {
      const result = createMenuItemSchema.safeParse({
        categoryId: 'not-a-uuid',
        nameEn: 'Coffee',
        price: '25.00',
      });
      expect(result.success).toBe(false);
    });

    it('defaults isAvailable to true', () => {
      const parsed = createMenuItemSchema.parse({
        categoryId: validCategoryId,
        nameEn: 'Shiro Wat',
        price: '120.00',
      });
      expect(parsed.isAvailable).toBe(true);
    });
  });

  describe('updateMenuItemSchema', () => {
    it('accepts partial updates for item fields', () => {
      const parsed = updateMenuItemSchema.parse({
        price: '220.50',
        isAvailable: false,
        isPublished: true,
      });
      expect(parsed.price).toBe('220.50');
      expect(parsed.isAvailable).toBe(false);
      expect(parsed.isPublished).toBe(true);
    });
  });

  describe('toggleItemAvailabilitySchema', () => {
    it('validates boolean isAvailable payload', () => {
      expect(toggleItemAvailabilitySchema.parse({ isAvailable: false }).isAvailable).toBe(false);
      expect(toggleItemAvailabilitySchema.parse({ isAvailable: true }).isAvailable).toBe(true);
      expect(toggleItemAvailabilitySchema.safeParse({}).success).toBe(false);
    });
  });

  describe('reorderMenuItemsSchema', () => {
    it('validates categoryId and ordered items list', () => {
      const parsed = reorderMenuItemsSchema.parse({
        categoryId: validCategoryId,
        items: [
          { id: '22222222-2222-4222-8222-222222222222', sortOrder: 0 },
          { id: '33333333-3333-4333-8333-333333333333', sortOrder: 1 },
        ],
      });
      expect(parsed.items.length).toBe(2);
    });
  });
});
