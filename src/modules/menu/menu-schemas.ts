import { z } from 'zod';

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .transform((value) => (value ? value : null))
    .nullable()
    .optional();

const supportedCurrencies = new Set(Intl.supportedValuesOf('currency'));

const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Use a three-letter ISO 4217 currency code.')
  .refine((value) => supportedCurrencies.has(value), 'Use a supported ISO 4217 currency code.');

const scheduleEntrySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    opensAt: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable(),
    closesAt: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable(),
    isClosed: z.boolean(),
  })
  .superRefine((entry, context) => {
    if (!entry.isClosed && (!entry.opensAt || !entry.closesAt)) {
      context.addIssue({
        code: 'custom',
        message: 'Opening and closing times are required for an open day.',
      });
    }
  });

const weeklyScheduleSchema = z
  .array(scheduleEntrySchema)
  .max(7)
  .superRefine((entries, context) => {
    if (entries.length !== 0 && entries.length !== 7) {
      context.addIssue({
        code: 'custom',
        message: 'A schedule must include either zero or all seven days.',
      });
    }
    if (new Set(entries.map((entry) => entry.dayOfWeek)).size !== entries.length) {
      context.addIssue({
        code: 'custom',
        message: 'Each day of the week must appear at most once.',
      });
    }
  });

export const menuTypes = [
  'GENERAL',
  'BREAKFAST',
  'LUNCH',
  'DINNER',
  'ROOM_SERVICE',
  'BAR',
  'MINIBAR',
  'SPECIALS',
  'OTHER',
] as const;

export const createMenuSchema = z
  .object({
    nameEn: z.string().trim().min(2).max(120),
    nameAm: optionalText(120, 'Amharic menu name'),
    type: z.enum(menuTypes),
    currency: currencySchema,
    availability: weeklyScheduleSchema.default([]),
  })
  .strict()
  .superRefine((input, context) => {
    if (input.availability.length !== 0 && input.availability.length !== 7) {
      context.addIssue({
        code: 'custom',
        path: ['availability'],
        message: 'Provide either no schedule or all seven days.',
      });
    }
  });

export const updateMenuSchema = z
  .object({
    nameEn: z.string().trim().min(2).max(120).optional(),
    nameAm: optionalText(120, 'Amharic menu name'),
    type: z.enum(menuTypes).optional(),
    currency: currencySchema.optional(),
    availability: weeklyScheduleSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one menu field to update.');

export type CreateMenuInput = z.infer<typeof createMenuSchema>;
export type UpdateMenuInput = z.infer<typeof updateMenuSchema>;
export type WeeklySchedule = z.infer<typeof weeklyScheduleSchema>;
