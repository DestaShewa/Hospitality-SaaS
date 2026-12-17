import { z } from 'zod';

export const dietaryTagValues = [
  'VEGETARIAN',
  'VEGAN',
  'GLUTEN_FREE',
  'DAIRY_FREE',
  'HALAL',
  'SPICY',
] as const;

export const allergenValues = [
  'GLUTEN',
  'CRUSTACEANS',
  'EGGS',
  'FISH',
  'PEANUTS',
  'SOY',
  'MILK',
  'TREE_NUTS',
  'CELERY',
  'MUSTARD',
  'SESAME',
  'SULPHITES',
  'LUPIN',
  'MOLLUSCS',
] as const;

const optionalText = (max: number) =>
  z.string().trim().max(max).transform((value) => value || null).nullable().optional();

export const priceSchema = z
  .union([z.number(), z.string()])
  .transform((val) => (typeof val === 'string' ? val.trim() : val.toString()))
  .refine(
    (val) => /^\d+(\.\d{1,2})?$/.test(val),
    'Price must be a valid non-negative number with at most 2 decimal places (e.g. 120.00)'
  )
  .refine((val) => Number(val) >= 0, 'Price must not be negative')
  .refine((val) => Number(val) <= 1000000, 'Price cannot exceed 1,000,000 currency units');

const optionalSpecialPriceSchema = z
  .union([priceSchema, z.literal('')])
  .transform((value) => value === '' ? null : value)
  .nullable()
  .optional();

const optionSchema = z.object({
  nameEn: z.string().trim().min(1).max(120),
  nameAm: optionalText(120),
  priceDelta: priceSchema,
  isAvailable: z.boolean().default(true),
});

export const optionGroupSchema = z
  .object({
    nameEn: z.string().trim().min(1).max(120),
    nameAm: optionalText(120),
    selection: z.enum(['SINGLE', 'MULTIPLE']).default('SINGLE'),
    isRequired: z.boolean().default(false),
    minSelections: z.number().int().min(0).max(20).default(0),
    maxSelections: z.number().int().min(1).max(20).default(1),
    options: z.array(optionSchema).min(1).max(20),
  })
  .superRefine((group, context) => {
    if (group.minSelections > group.maxSelections) {
      context.addIssue({
        code: 'custom',
        path: ['minSelections'],
        message: 'Minimum selections cannot exceed the maximum.',
      });
    }
    if (group.isRequired && group.minSelections === 0) {
      context.addIssue({
        code: 'custom',
        path: ['minSelections'],
        message: 'Required choices need at least one selection.',
      });
    }
    if (group.selection === 'SINGLE' && group.maxSelections !== 1) {
      context.addIssue({
        code: 'custom',
        path: ['maxSelections'],
        message: 'Single-choice groups can select only one option.',
      });
    }
    if (group.maxSelections > group.options.length) {
      context.addIssue({
        code: 'custom',
        path: ['maxSelections'],
        message: 'Maximum selections cannot exceed the available options.',
      });
    }
  });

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
  ingredientsEn: optionalText(2000),
  ingredientsAm: optionalText(2000),
  dietaryTags: z.array(z.enum(dietaryTagValues)).max(dietaryTagValues.length).default([]),
  allergens: z.array(z.enum(allergenValues)).max(allergenValues.length).default([]),
  isChefRecommended: z.boolean().default(false),
  specialLabelEn: optionalText(120),
  specialLabelAm: optionalText(120),
  specialPrice: optionalSpecialPriceSchema,
  availableFrom: z.string().datetime({ offset: true }).nullable().optional(),
  availableUntil: z.string().datetime({ offset: true }).nullable().optional(),
  optionGroups: z.array(optionGroupSchema).max(10).default([]),
  isAvailable: z.boolean().default(true),
}).superRefine((input, context) => {
  if (input.availableFrom && input.availableUntil && input.availableFrom >= input.availableUntil) {
    context.addIssue({
      code: 'custom',
      path: ['availableUntil'],
      message: 'The end time must be after the start time.',
    });
  }
  if (input.specialPrice && Number(input.specialPrice) > Number(input.price)) {
    context.addIssue({
      code: 'custom',
      path: ['specialPrice'],
      message: 'A special price cannot be higher than the regular price.',
    });
  }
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
  ingredientsEn: optionalText(2000),
  ingredientsAm: optionalText(2000),
  dietaryTags: z.array(z.enum(dietaryTagValues)).max(dietaryTagValues.length).optional(),
  allergens: z.array(z.enum(allergenValues)).max(allergenValues.length).optional(),
  isChefRecommended: z.boolean().optional(),
  specialLabelEn: optionalText(120),
  specialLabelAm: optionalText(120),
  specialPrice: optionalSpecialPriceSchema,
  availableFrom: z.string().datetime({ offset: true }).nullable().optional(),
  availableUntil: z.string().datetime({ offset: true }).nullable().optional(),
  optionGroups: z.array(optionGroupSchema).max(10).optional(),
  isAvailable: z.boolean().optional(),
  isPublished: z.boolean().optional(),
}).superRefine((input, context) => {
  if (input.availableFrom && input.availableUntil && input.availableFrom >= input.availableUntil) {
    context.addIssue({
      code: 'custom',
      path: ['availableUntil'],
      message: 'The end time must be after the start time.',
    });
  }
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

export type CreateMenuItemInput = z.input<typeof createMenuItemSchema>;
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;
export type ToggleItemAvailabilityInput = z.infer<typeof toggleItemAvailabilitySchema>;
export type ReorderMenuItemsInput = z.infer<typeof reorderMenuItemsSchema>;
