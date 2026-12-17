import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  createMenuItemSchema,
  optionGroupSchema,
} from '@/modules/menu/items-schemas';
import { categoryStarterTemplates } from '@/modules/menu/category-templates';
import {
  detectMenuImageType,
  MAX_MENU_IMAGE_BYTES,
  uploadMenuImage,
} from '@/modules/menu/image-storage';
import { createMenuSchema } from '@/modules/menu/menu-schemas';

describe('hospitality menu content', () => {
  const categoryId = '33333333-3333-4333-8333-333333333333';

  it('accepts localized dietary, allergen, offer, and customer option details', () => {
    const parsed = createMenuItemSchema.parse({
      categoryId,
      nameEn: 'Flat white',
      price: '120',
      specialPrice: '100',
      specialLabelEn: "Today's special",
      isChefRecommended: true,
      dietaryTags: ['VEGETARIAN'],
      allergens: ['MILK'],
      optionGroups: [{
        nameEn: 'Milk',
        selection: 'SINGLE',
        isRequired: true,
        minSelections: 1,
        maxSelections: 1,
        options: [
          { nameEn: 'Whole milk', priceDelta: '0' },
          { nameEn: 'Oat milk', priceDelta: '15' },
        ],
      }],
    });

    expect(parsed.dietaryTags).toEqual(['VEGETARIAN']);
    expect(parsed.allergens).toEqual(['MILK']);
    expect(parsed.specialPrice).toBe('100');
    expect(parsed.optionGroups[0]?.options[1]?.priceDelta).toBe('15');
  });

  it('rejects special prices above the regular price and invalid time windows', () => {
    expect(createMenuItemSchema.safeParse({
      categoryId,
      nameEn: 'Coffee',
      price: '100',
      specialPrice: '101',
    }).success).toBe(false);

    expect(createMenuItemSchema.safeParse({
      categoryId,
      nameEn: 'Coffee',
      price: '100',
      availableFrom: '2026-12-17T12:00:00Z',
      availableUntil: '2026-12-17T11:00:00Z',
    }).success).toBe(false);
  });

  it('treats a blank optional special price as no offer price', () => {
    const parsed = createMenuItemSchema.parse({
      categoryId,
      nameEn: 'Coffee',
      price: '100',
      specialPrice: '',
    });
    expect(parsed.specialPrice).toBeNull();
  });

  it('requires a valid selection rule and enough options for customizable products', () => {
    expect(optionGroupSchema.safeParse({
      nameEn: 'Extras',
      selection: 'MULTIPLE',
      minSelections: 1,
      maxSelections: 2,
      options: [{ nameEn: 'Whipped cream', priceDelta: '10' }],
    }).success).toBe(false);
  });

  it('offers category starters suited to each hospitality type', () => {
    expect(categoryStarterTemplates.CAFE).toContain('Iced Coffee');
    expect(categoryStarterTemplates.HOTEL).toContain('Minibar');
    expect(categoryStarterTemplates.RESORT).toContain('Beach Restaurant');
    expect(categoryStarterTemplates.RESTAURANT).toContain('Traditional Ethiopian Food');
  });

  it('accepts supported international currencies and rejects unknown codes', () => {
    expect(createMenuSchema.safeParse({
      nameEn: 'Breakfast',
      type: 'BREAKFAST',
      currency: 'USD',
    }).success).toBe(true);
    expect(createMenuSchema.safeParse({
      nameEn: 'Breakfast',
      type: 'BREAKFAST',
      currency: 'ZZZ',
    }).success).toBe(false);
  });

  it('recognizes safe raster formats and rejects oversized uploads', async () => {
    expect(detectMenuImageType(Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]))).toEqual({ extension: 'png', contentType: 'image/png' });
    expect(detectMenuImageType(Uint8Array.from([0xff, 0xd8, 0xff]))).toEqual({
      extension: 'jpg',
      contentType: 'image/jpeg',
    });
    expect(detectMenuImageType(new TextEncoder().encode('<svg></svg>'))).toBeNull();
    const oversizedFile = new File(
      [new Uint8Array(MAX_MENU_IMAGE_BYTES + 1)],
      'large.png',
      { type: 'image/png' }
    );
    await expect(uploadMenuImage('business-id', oversizedFile)).rejects.toThrow('smaller than 5 MB');
  });
});
