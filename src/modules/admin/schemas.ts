import { z } from 'zod';
import { hospitalityTypes } from '@/modules/businesses/hospitality-types';

export const RESERVED_SLUGS = new Set([
  'api',
  'admin',
  'platform',
  'dashboard',
  'login',
  'logout',
  'register',
  'invite',
  'm',
  'health',
  'static',
  'assets',
  'auth',
  'public',
  '_next',
  'favicon.ico',
]);

export const ONBOARDING_BUSINESS_STATUSES = ['DRAFT', 'ACTIVE'] as const;
export const SUPPORTED_LOCALES = ['EN', 'AM'] as const;
export const BRAND_FONTS = ['SANS', 'SERIF', 'MONO'] as const;
export const HOSPITALITY_TYPES = hospitalityTypes;

export function slugifyBusinessName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID_SCHEMA = z.string().uuid();

export function isUuid(value: string): boolean {
  return UUID_SCHEMA.safeParse(value).success;
}

export const slugSchema = z.preprocess(
  (value) => (typeof value === 'string' ? normalizeSlug(value) : value),
  z
    .string({
      error: 'Business slug is required',
    })
    .min(3, 'Slug must be at least 3 characters')
    .max(64, 'Slug must be at most 64 characters')
    .regex(SLUG_PATTERN, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .refine((value) => !RESERVED_SLUGS.has(value), 'This slug is reserved by the platform')
);

const optionalTrimmedString = (maxLength: number, label: string) =>
  z.preprocess(
    (value) => {
      if (typeof value !== 'string') {
        return null;
      }
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    },
    z
      .string()
      .max(maxLength, `${label} must be at most ${maxLength} characters`)
      .nullable()
  );

const optionalHttpUrl = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  },
  z
    .string()
    .max(2048, 'Logo URL must be at most 2048 characters')
    .url('Logo URL must be a valid HTTP or HTTPS URL')
    .refine((value) => /^https?:\/\//i.test(value), {
      message: 'Logo URL must use HTTP or HTTPS',
    })
    .nullable()
);

export const businessTypeSchema = z
  .string()
  .trim()
  .min(2, 'Business category must be at least 2 characters')
  .max(80, 'Business category must be at most 80 characters');

export const brandColorSchema = z.string().regex(
  /^#[0-9a-fA-F]{6}$/,
  'Use a six-digit hex color (for example #183D32)'
);

export const ownerEmailSchema = z
  .string({
    error: 'Owner email is required',
  })
  .trim()
  .min(1, 'Owner email is required')
  .email('Please enter a valid owner email address')
  .transform((value) => value.toLowerCase());

export const ownerPasswordSchema = z
  .string({
    error: 'Initial password is required for a new owner account',
  })
  .min(1, 'Initial password is required for a new owner account')
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const createBusinessWithOwnerSchema = z.object({
  nameEn: z
    .string({
      error: 'Business name is required',
    })
    .trim()
    .min(2, 'Business name must be at least 2 characters')
    .max(120, 'Business name must be at most 120 characters'),
  nameAm: optionalTrimmedString(120, 'Amharic business name'),
  businessType: businessTypeSchema,
  hospitalityType: z.enum(HOSPITALITY_TYPES).default('OTHER'),
  slug: slugSchema,
  descriptionEn: optionalTrimmedString(500, 'Description'),
  phone: optionalTrimmedString(40, 'Phone number'),
  addressEn: optionalTrimmedString(200, 'Location / address'),
  logoUrl: optionalHttpUrl,
  slogan: optionalTrimmedString(140, 'Slogan'),
  brandPrimaryColor: brandColorSchema.default('#183D32'),
  brandSecondaryColor: brandColorSchema.default('#F7F5EF'),
  brandAccentColor: brandColorSchema.default('#FDE68A'),
  brandFont: z.enum(BRAND_FONTS).default('SANS'),
  defaultLocale: z.enum(SUPPORTED_LOCALES).default('EN'),
  status: z.enum(ONBOARDING_BUSINESS_STATUSES).default('DRAFT'),
  ownerEmail: ownerEmailSchema,
  ownerName: z.preprocess(
    (value) => {
      if (typeof value !== 'string') {
        return '';
      }
      return value.trim();
    },
    z.string().max(120, 'Owner name must be at most 120 characters')
  ),
  ownerPassword: z.preprocess(
    (value) => {
      if (typeof value !== 'string' || value.length === 0) {
        return undefined;
      }
      return value;
    },
    ownerPasswordSchema.optional()
  ),
});

export type CreateBusinessWithOwnerInput = z.infer<typeof createBusinessWithOwnerSchema>;

export const updatePlatformBusinessBrandSchema = z.object({
  businessType: businessTypeSchema,
  logoUrl: optionalHttpUrl,
  slogan: optionalTrimmedString(140, 'Slogan'),
  brandPrimaryColor: brandColorSchema,
  brandSecondaryColor: brandColorSchema,
  brandAccentColor: brandColorSchema,
  brandFont: z.enum(BRAND_FONTS),
}).strict();

export type UpdatePlatformBusinessBrandInput = z.infer<
  typeof updatePlatformBusinessBrandSchema
>;

export const ownerLookupSchema = z.object({
  email: ownerEmailSchema,
});

export type BusinessStatusValue = 'DRAFT' | 'ACTIVE' | 'SUSPENDED';
export type LocaleValue = 'EN' | 'AM';
export type HospitalityTypeValue = (typeof HOSPITALITY_TYPES)[number];

export interface BusinessOwnerSummary {
  id: string;
  name: string;
  email: string;
}

export interface PlatformBusinessSummary {
  id: string;
  slug: string;
  nameEn: string;
  nameAm: string | null;
  businessType: string;
  hospitalityType: HospitalityTypeValue;
  status: BusinessStatusValue;
  defaultLocale: LocaleValue;
  phone: string | null;
  addressEn: string | null;
  createdAt: string;
  owners: BusinessOwnerSummary[];
}

export interface PlatformBusinessDetail extends PlatformBusinessSummary {
  descriptionEn: string | null;
  logoUrl: string | null;
  slogan: string | null;
  brandPrimaryColor: string;
  brandSecondaryColor: string;
  brandAccentColor: string;
  brandFont: (typeof BRAND_FONTS)[number];
  updatedAt: string;
  suspendedAt: string | null;
  suspensionReason: string | null;
  subscription: {
    id: string;
    planName: string;
    status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';
    startsAt: string;
    endsAt: string | null;
    notes: string | null;
  } | null;
}

export interface PlatformOverviewData {
  totalBusinesses: number;
  activeBusinesses: number;
  draftBusinesses: number;
  businesses: PlatformBusinessSummary[];
}

export interface CreateBusinessResult {
  business: {
    id: string;
    slug: string;
    nameEn: string;
    nameAm: string | null;
    businessType: string;
    hospitalityType: HospitalityTypeValue;
    descriptionEn: string | null;
    phone: string | null;
    addressEn: string | null;
    logoUrl: string | null;
    slogan: string | null;
    brandPrimaryColor: string;
    brandSecondaryColor: string;
    brandAccentColor: string;
    brandFont: (typeof BRAND_FONTS)[number];
    defaultLocale: LocaleValue;
    status: BusinessStatusValue;
    createdAt: string;
  };
  owner: {
    id: string;
    name: string;
    email: string;
    createdNewAccount: boolean;
  };
}
