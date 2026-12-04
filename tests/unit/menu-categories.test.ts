import { describe, expect, it } from 'vitest';
import {
  createCategorySchema,
  updateCategorySchema,
  reorderCategoriesSchema,
} from '@/modules/menu/categories-schemas';

describe('Menu Categories Zod Schemas', () => {
  it('accepts valid category creation input and transforms empty optional strings to null', () => {
    const parsed = createCategorySchema.parse({
      nameEn: 'Hot Beverages',
      nameAm: 'ትኩስ መጠጦች',
      descriptionEn: 'Coffee and tea',
      descriptionAm: '',
      isActive: true,
    });

    expect(parsed.nameEn).toBe('Hot Beverages');
    expect(parsed.nameAm).toBe('ትኩስ መጠጦች');
    expect(parsed.descriptionEn).toBe('Coffee and tea');
    expect(parsed.descriptionAm).toBeNull();
    expect(parsed.isActive).toBe(true);
  });

  it('rejects category creation without English name', () => {
    const result = createCategorySchema.safeParse({
      nameEn: '',
    });
    expect(result.success).toBe(false);
  });

  it('accepts partial update input', () => {
    const parsed = updateCategorySchema.parse({
      nameEn: 'Updated Section',
      isActive: false,
      isPublished: true,
    });
    expect(parsed.nameEn).toBe('Updated Section');
    expect(parsed.isActive).toBe(false);
    expect(parsed.isPublished).toBe(true);
  });

  it('validates reorder input items array', () => {
    const parsed = reorderCategoriesSchema.parse({
      items: [
        { id: '11111111-1111-4111-8111-111111111111', sortOrder: 0 },
        { id: '22222222-2222-4222-8222-222222222222', sortOrder: 1 },
      ],
    });
    expect(parsed.items.length).toBe(2);
  });
});
