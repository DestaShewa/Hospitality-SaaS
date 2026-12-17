import { z } from 'zod';

export const createCategorySchema = z.object({
  menuId: z.string().uuid('Please select a valid menu').optional(),
  nameEn: z
    .string({
      error: 'English category name is required',
    })
    .trim()
    .min(1, 'English category name cannot be empty')
    .max(100, 'English category name must be at most 100 characters'),
  nameAm: z
    .string()
    .trim()
    .max(100, 'Amharic category name must be at most 100 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  descriptionEn: z
    .string()
    .trim()
    .max(500, 'Description must be at most 500 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  descriptionAm: z
    .string()
    .trim()
    .max(500, 'Amharic description must be at most 500 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  isActive: z.boolean().default(true),
});

export const updateCategorySchema = createCategorySchema
  .omit({ menuId: true })
  .partial()
  .extend({
  isPublished: z.boolean().optional(),
});

export const reorderCategoriesSchema = z.object({
  menuId: z.string().uuid('Please select a valid menu').optional(),
  items: z.array(
    z.object({
      id: z.string().uuid('Invalid category ID'),
      sortOrder: z.number().int('Sort order must be an integer'),
    })
  ),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ReorderCategoriesInput = z.infer<typeof reorderCategoriesSchema>;
