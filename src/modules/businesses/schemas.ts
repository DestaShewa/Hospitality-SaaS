import { z } from 'zod';
import { hospitalityTypes } from './hospitality-types';

export const updateBusinessProfileSchema = z.object({
  hospitalityType: z.enum(hospitalityTypes).optional(),
  nameEn: z
    .string({
      error: 'Business English name is required',
    })
    .trim()
    .min(1, 'Business English name cannot be empty')
    .max(100, 'Business English name must be at most 100 characters'),
  nameAm: z
    .string()
    .trim()
    .max(100, 'Amharic name must be at most 100 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  slug: z
    .string({
      error: 'Business slug is required',
    })
    .trim()
    .min(2, 'Slug must be at least 2 characters')
    .max(50, 'Slug must be at most 50 characters')
    .regex(
      /^[a-z0-9-]+$/,
      'Slug may only contain lowercase letters, numbers, and hyphens'
    ),
  descriptionEn: z
    .string()
    .trim()
    .max(1000, 'Description must be at most 1000 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  descriptionAm: z
    .string()
    .trim()
    .max(1000, 'Amharic description must be at most 1000 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  phone: z
    .string()
    .trim()
    .max(30, 'Phone must be at most 30 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  email: z
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional()
    .refine((val) => !val || z.string().email().safeParse(val).success, {
      message: 'Please enter a valid email address',
    }),
  whatsapp: z
    .string()
    .trim()
    .max(30, 'WhatsApp number must be at most 30 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  website: z
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: 'Please enter a valid website URL',
    }),
  facebookUrl: z
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: 'Please enter a valid Facebook URL',
    }),
  instagramUrl: z
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: 'Please enter a valid Instagram URL',
    }),
  tiktokUrl: z
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: 'Please enter a valid TikTok URL',
    }),
  addressEn: z
    .string()
    .trim()
    .max(200, 'Address must be at most 200 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  addressAm: z
    .string()
    .trim()
    .max(200, 'Amharic address must be at most 200 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  city: z
    .string()
    .trim()
    .max(100, 'City must be at most 100 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  country: z
    .string()
    .trim()
    .max(100, 'Country must be at most 100 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  openingHoursText: z
    .string()
    .trim()
    .max(300, 'Opening hours text must be at most 300 characters')
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  timeZone: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, 'Use a valid IANA timezone.'),
  defaultLocale: z.enum(['EN', 'AM']).default('EN'),
});

export type UpdateBusinessProfileInput = z.infer<typeof updateBusinessProfileSchema>;
