import { z } from 'zod';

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
  slug: slugSchema,
  descriptionEn: optionalTrimmedString(500, 'Description'),
  phone: optionalTrimmedString(40, 'Phone number'),
  addressEn: optionalTrimmedString(200, 'Location / address'),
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

export const ownerLookupSchema = z.object({
  email: ownerEmailSchema,
});

export type BusinessStatusValue = 'DRAFT' | 'ACTIVE' | 'SUSPENDED';
export type LocaleValue = 'EN' | 'AM';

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
  status: BusinessStatusValue;
  defaultLocale: LocaleValue;
  phone: string | null;
  addressEn: string | null;
  createdAt: string;
  owners: BusinessOwnerSummary[];
}

export interface PlatformBusinessDetail extends PlatformBusinessSummary {
  descriptionEn: string | null;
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
    descriptionEn: string | null;
    phone: string | null;
    addressEn: string | null;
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
