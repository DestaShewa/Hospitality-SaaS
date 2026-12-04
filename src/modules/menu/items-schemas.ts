import { z } from 'zod';

export const priceSchema = z
  .union([z.number(), z.string()])
  .transform((val) => (typeof val === 'string' ? val.trim() : val.toString()))
  .refine(
    (val) => /^\d+(\.\d{1,2})?$/.test(val),
    'Price must be a valid non-negative number with at most 2 decimal places (e.g. 120.00)'
  )
  .refine((val) => Number(val) >= 0, 'Price must not be negative')
  .refine((val) => Number(val) <= 1000000, 'Price cannot exceed 1,000,000 ETB');

export const createMenuItemSchema = z.object({
  categoryId: z.string().uuid('Please select a valid menu category'),
  nameEn: z
    .string({
      error: 'English item name is required',
    })
    .trim()
    .min(1, 'English item name cannot be empty')
    .max(100, 'English item name must be at most 100 characters'),
  nameAm: z
    .string()
    .trim()
    .max(100, 'Amharic item name must be at most 100 characters')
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
  price: priceSchema,
  imageUrl: z
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: 'Please provide a valid image URL',
    }),
  isAvailable: z.boolean().default(true),
});

export const updateMenuItemSchema = z.object({
  categoryId: z.string().uuid('Please select a valid menu category').optional(),
  nameEn: z
    .string()
    .trim()
    .min(1, 'English item name cannot be empty')
    .max(100, 'English item name must be at most 100 characters')
    .optional(),
  nameAm: z
    .string()
    .trim()
    .max(100, 'Amharic item name must be at most 100 characters')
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
  price: priceSchema.optional(),
  imageUrl: z
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: 'Please provide a valid image URL',
    }),
  isAvailable: z.boolean().optional(),
  isPublished: z.boolean().optional(),
});

export const toggleItemAvailabilitySchema = z.object({
  isAvailable: z.boolean({
    error: 'isAvailable boolean is required',
  }),
});

export const reorderMenuItemsSchema = z.object({
  categoryId: z.string().uuid('Valid category ID required for item reordering'),
  items: z.array(
    z.object({
      id: z.string().uuid('Invalid menu item ID'),
      sortOrder: z.number().int('Sort order must be an integer'),
    })
  ),
});

export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>;
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;
export type ToggleItemAvailabilityInput = z.infer<typeof toggleItemAvailabilitySchema>;
export type ReorderMenuItemsInput = z.infer<typeof reorderMenuItemsSchema>;
