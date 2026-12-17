import 'server-only';
import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { hashPassword } from 'better-auth/crypto';
import { getPrismaClient } from '@/lib/db/prisma';
import {
  createBusinessWithOwnerSchema,
  isUuid,
  ownerLookupSchema,
  ownerPasswordSchema,
  type CreateBusinessResult,
  type PlatformBusinessDetail,
  type PlatformBusinessSummary,
  type PlatformOverviewData,
  type UpdatePlatformBusinessBrandInput,
} from './schemas';
import { createDefaultMenu } from '@/modules/menu/menus-service';

export class PlatformValidationError extends Error {
  readonly statusCode = 400;
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'PlatformValidationError';
    this.fieldErrors = fieldErrors;
  }
}

export class PlatformConflictError extends Error {
  readonly statusCode = 409;
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = 'PlatformConflictError';
    this.field = field;
  }
}

interface PrismaErrorLike {
  code?: unknown;
  meta?: {
    target?: unknown;
  };
}

function mapPrismaConflict(error: unknown): PlatformConflictError | null {
  if (!error || typeof error !== 'object') {
    return null;
  }

  const candidate = error as PrismaErrorLike;
  if (candidate.code !== 'P2002') {
    return null;
  }

  const targets = Array.isArray(candidate.meta?.target)
    ? candidate.meta.target.map((item) => String(item))
    : [];

  if (targets.some((target) => target.includes('slug'))) {
    return new PlatformConflictError('A business with this slug already exists.', 'slug');
  }

  if (targets.some((target) => target.includes('email'))) {
    return new PlatformConflictError(
      'An account with this owner email was created concurrently. Please retry.',
      'ownerEmail'
    );
  }

  return new PlatformConflictError('This business or owner assignment already exists.');
}

function collectZodFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export async function getPlatformOverviewData(
  prisma: PrismaClient = getPrismaClient()
): Promise<PlatformOverviewData> {
  const rows = await prisma.business.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      slug: true,
      nameEn: true,
      nameAm: true,
      businessType: true,
      hospitalityType: true,
      status: true,
      defaultLocale: true,
      phone: true,
      addressEn: true,
      createdAt: true,
      memberships: {
        where: { role: 'OWNER' },
        orderBy: { createdAt: 'asc' },
        select: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });

  const businesses: PlatformBusinessSummary[] = rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    nameEn: row.nameEn,
    nameAm: row.nameAm,
    businessType: row.businessType,
    hospitalityType: row.hospitalityType,
    status: row.status,
    defaultLocale: row.defaultLocale,
    phone: row.phone,
    addressEn: row.addressEn,
    createdAt: row.createdAt.toISOString(),
    owners: row.memberships.map((membership) => ({
      id: membership.user.id,
      name: membership.user.name,
      email: membership.user.email,
    })),
  }));

  const activeBusinesses = businesses.filter((b) => b.status === 'ACTIVE').length;
  const draftBusinesses = businesses.filter((b) => b.status === 'DRAFT').length;

  return {
    totalBusinesses: businesses.length,
    activeBusinesses,
    draftBusinesses,
    businesses,
  };
}

export async function getPlatformBusinessDetail(
  businessId: string,
  prisma: PrismaClient = getPrismaClient()
): Promise<PlatformBusinessDetail | null> {
  if (!isUuid(businessId)) {
    return null;
  }

  const row = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      slug: true,
      nameEn: true,
      nameAm: true,
      businessType: true,
      hospitalityType: true,
      descriptionEn: true,
      logoUrl: true,
      slogan: true,
      brandPrimaryColor: true,
      brandSecondaryColor: true,
      brandAccentColor: true,
      brandFont: true,
      status: true,
      defaultLocale: true,
      phone: true,
      addressEn: true,
      createdAt: true,
      updatedAt: true,
      suspendedAt: true,
      suspensionReason: true,
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
      memberships: {
        where: { role: 'OWNER' },
        orderBy: { createdAt: 'asc' },
        select: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.nameEn,
    nameAm: row.nameAm,
    businessType: row.businessType,
    hospitalityType: row.hospitalityType,
    descriptionEn: row.descriptionEn,
    logoUrl: row.logoUrl,
    slogan: row.slogan,
    brandPrimaryColor: row.brandPrimaryColor,
    brandSecondaryColor: row.brandSecondaryColor,
    brandAccentColor: row.brandAccentColor,
    brandFont: row.brandFont,
    status: row.status,
    defaultLocale: row.defaultLocale,
    phone: row.phone,
    addressEn: row.addressEn,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    suspendedAt: row.suspendedAt?.toISOString() ?? null,
    suspensionReason: row.suspensionReason,
    subscription: row.subscriptions[0]
      ? {
          id: row.subscriptions[0].id,
          planName: row.subscriptions[0].planName,
          status: row.subscriptions[0].status,
          startsAt: row.subscriptions[0].startsAt.toISOString(),
          endsAt: row.subscriptions[0].endsAt?.toISOString() ?? null,
          notes: row.subscriptions[0].notes,
        }
      : null,
    owners: row.memberships.map((membership) => ({
      id: membership.user.id,
      name: membership.user.name,
      email: membership.user.email,
    })),
  };
}

export async function lookupOwnerByEmail(
  rawEmail: unknown,
  prisma: PrismaClient = getPrismaClient()
): Promise<{
  exists: boolean;
  owner: { id: string; name: string; email: string } | null;
}> {
  const parsed = ownerLookupSchema.safeParse({ email: rawEmail });
  if (!parsed.success) {
    throw new PlatformValidationError(
      'Please enter a valid owner email address.',
      collectZodFieldErrors(parsed.error.issues)
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: {
      id: true,
      name: true,
      email: true,
      isPlatformAdmin: true,
    },
  });

  return {
    exists: Boolean(user),
    owner: user,
  };
}

export interface CreateBusinessDeps {
  prisma?: PrismaClient;
  hashPasswordFn?: (password: string) => Promise<string>;
  creatorUserId?: string;
}

export async function createBusinessWithOwner(
  rawInput: unknown,
  deps: CreateBusinessDeps = {}
): Promise<CreateBusinessResult> {
  const prisma = deps.prisma ?? getPrismaClient();
  const hashFn = deps.hashPasswordFn ?? hashPassword;

  const parsed = createBusinessWithOwnerSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors = collectZodFieldErrors(parsed.error.issues);
    throw new PlatformValidationError(
      'Please review the highlighted business and owner fields.',
      fieldErrors
    );
  }

  const input = parsed.data;

  const existingSlug = await prisma.business.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });

  if (existingSlug) {
    throw new PlatformConflictError('A business with this slug already exists.', 'slug');
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: input.ownerEmail },
    select: {
      id: true,
      name: true,
      email: true,
      isPlatformAdmin: true,
    },
  });
  if (existingUser?.isPlatformAdmin) {
    throw new PlatformValidationError('A platform administrator cannot be assigned as a business owner.');
  }

  let precomputedPasswordHash: string | null = null;
  if (!existingUser) {
    const fieldErrors: Record<string, string> = {};
    if (input.ownerName.trim().length < 2) {
      fieldErrors.ownerName = 'Owner full name is required (at least 2 characters)';
    }
    const passwordCheck = ownerPasswordSchema.safeParse(input.ownerPassword);
    if (!passwordCheck.success) {
      fieldErrors.ownerPassword =
        passwordCheck.error.issues[0]?.message ??
        'Initial password is required for a new owner account';
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new PlatformValidationError(
        'A name and initial password are required to create a new owner account.',
        fieldErrors
      );
    }

    precomputedPasswordHash = await hashFn(passwordCheck.data!);
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const slugTaken = await tx.business.findUnique({
        where: { slug: input.slug },
        select: { id: true },
      });

      if (slugTaken) {
        throw new PlatformConflictError('A business with this slug already exists.', 'slug');
      }

      let ownerUser = await tx.user.findUnique({
        where: { email: input.ownerEmail },
        select: {
          id: true,
          name: true,
          email: true,
          isPlatformAdmin: true,
        },
      });
      if (ownerUser?.isPlatformAdmin) {
        throw new PlatformValidationError(
          'A platform administrator cannot be assigned as a business owner.'
        );
      }

      let createdNewAccount = false;

      if (!ownerUser) {
        if (!precomputedPasswordHash) {
          throw new PlatformConflictError(
            'Owner account state changed while processing. Please try again.',
            'ownerEmail'
          );
        }

        const newUserId = randomUUID();
        const newOwnerUser = await tx.user.create({
          data: {
            id: newUserId,
            email: input.ownerEmail,
            name: input.ownerName.trim(),
            emailVerified: false,
            isPlatformAdmin: false,
            ...(deps.creatorUserId ? { createdById: deps.creatorUserId } : {}),
          },
          select: {
            id: true,
            name: true,
            email: true,
            isPlatformAdmin: true,
          },
        });
        ownerUser = newOwnerUser;

        await tx.account.create({
          data: {
            id: randomUUID(),
            accountId: newOwnerUser.id,
            providerId: 'credential',
            userId: newOwnerUser.id,
            password: precomputedPasswordHash,
          },
        });

        createdNewAccount = true;
      }

      if (!ownerUser) {
        throw new PlatformConflictError(
          'Owner account could not be resolved. Please retry.',
          'ownerEmail'
        );
      }

      const business = await tx.business.create({
        data: {
          slug: input.slug,
          nameEn: input.nameEn,
          nameAm: input.nameAm,
          businessType: input.businessType,
          hospitalityType: input.hospitalityType,
          descriptionEn: input.descriptionEn,
          phone: input.phone,
          addressEn: input.addressEn,
          logoUrl: input.logoUrl,
          slogan: input.slogan,
          brandPrimaryColor: input.brandPrimaryColor,
          brandSecondaryColor: input.brandSecondaryColor,
          brandAccentColor: input.brandAccentColor,
          brandFont: input.brandFont,
          defaultLocale: input.defaultLocale,
          status: input.status,
        },
        select: {
          id: true,
          slug: true,
          nameEn: true,
          nameAm: true,
          businessType: true,
          hospitalityType: true,
          descriptionEn: true,
          phone: true,
          addressEn: true,
          logoUrl: true,
          slogan: true,
          brandPrimaryColor: true,
          brandSecondaryColor: true,
          brandAccentColor: true,
          brandFont: true,
          defaultLocale: true,
          status: true,
          createdAt: true,
        },
      });

      await createDefaultMenu(tx, business);

      if ('subscription' in tx && typeof tx.subscription?.create === 'function') {
        await tx.subscription.create({
          data: {
            businessId: business.id,
            planName: 'PILOT',
            status: 'TRIAL',
            startsAt: new Date(),
            endsAt: null,
          },
        });
      }

      await tx.businessMembership.create({
        data: {
          businessId: business.id,
          userId: ownerUser.id,
          role: 'OWNER',
        },
      });

      return {
        business: {
          ...business,
          createdAt: business.createdAt.toISOString(),
        },
        owner: {
          id: ownerUser.id,
          name: ownerUser.name,
          email: ownerUser.email,
          createdNewAccount,
        },
      };
    });
  } catch (error) {
    if (error instanceof PlatformConflictError || error instanceof PlatformValidationError) {
      throw error;
    }

    const mappedConflict = mapPrismaConflict(error);
    if (mappedConflict) {
      throw mappedConflict;
    }

    throw error;
  }
}

export async function updatePlatformBusinessBrand(
  businessId: string,
  actorId: string,
  input: UpdatePlatformBusinessBrandInput
) {
  if (!isUuid(businessId)) return null;
  const prisma = getPrismaClient();
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true },
  });
  if (!business) return null;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.business.update({
      where: { id: businessId },
      data: input,
      select: {
        id: true,
        businessType: true,
        hospitalityType: true,
        logoUrl: true,
        slogan: true,
        brandPrimaryColor: true,
        brandSecondaryColor: true,
        brandAccentColor: true,
        brandFont: true,
      },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        businessId,
        action: 'PLATFORM_BUSINESS_BRANDING_UPDATED',
        targetType: 'Business',
        targetId: businessId,
        metadata: { updatedFields: Object.keys(input) },
      },
    });
    return updated;
  });
}
