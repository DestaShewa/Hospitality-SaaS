import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import type { UpdateBusinessProfileInput } from './schemas';

export class BusinessConflictError extends Error {
  readonly statusCode = 409;
  constructor(message = 'Business slug is already in use') {
    super(message);
    this.name = 'BusinessConflictError';
  }
}

export async function updateBusinessProfile(
  businessId: string,
  userId: string,
  input: UpdateBusinessProfileInput
) {
  const prisma = getPrismaClient();
  const currentBusiness = await prisma.business.findUnique({
    where: { id: businessId },
  });

  if (!currentBusiness) {
    throw new Error('Business not found');
  }

  const isSlugChanging = input.slug !== currentBusiness.slug;

  if (isSlugChanging) {
    // Check slug collision in Business table
    const existingBusinessWithSlug = await prisma.business.findUnique({
      where: { slug: input.slug },
    });

    if (existingBusinessWithSlug && existingBusinessWithSlug.id !== businessId) {
      throw new BusinessConflictError('This business slug is already claimed by another restaurant or café.');
    }

    // Check slug collision in BusinessSlugHistory
    const existingHistoryWithSlug = await prisma.businessSlugHistory.findUnique({
      where: { slug: input.slug },
    });

    if (existingHistoryWithSlug && existingHistoryWithSlug.businessId !== businessId) {
      throw new BusinessConflictError('This business slug is reserved by historical QR continuity records.');
    }
  }

  return prisma.$transaction(async (tx) => {
    if (isSlugChanging) {
      // Archive old slug into BusinessSlugHistory if not already present
      const existingHistory = await tx.businessSlugHistory.findUnique({
        where: { slug: currentBusiness.slug },
      });

      if (!existingHistory) {
        await tx.businessSlugHistory.create({
          data: {
            businessId,
            slug: currentBusiness.slug,
          },
        });
      }

      // If the new slug was previously in history for this business, remove it
      await tx.businessSlugHistory.deleteMany({
        where: {
          businessId,
          slug: input.slug,
        },
      });
    }

    const updatedBusiness = await tx.business.update({
      where: { id: businessId },
      data: {
        ...(input.hospitalityType !== undefined ? { hospitalityType: input.hospitalityType } : {}),
        nameEn: input.nameEn,
        nameAm: input.nameAm,
        slug: input.slug,
        descriptionEn: input.descriptionEn,
        descriptionAm: input.descriptionAm,
        phone: input.phone,
        email: input.email,
        whatsapp: input.whatsapp,
        website: input.website,
        facebookUrl: input.facebookUrl,
        instagramUrl: input.instagramUrl,
        tiktokUrl: input.tiktokUrl,
        addressEn: input.addressEn,
        addressAm: input.addressAm,
        city: input.city,
        country: input.country,
        openingHoursText: input.openingHoursText,
        timeZone: input.timeZone,
        defaultLocale: input.defaultLocale,
      },
    });

    // Record audit log
    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'BUSINESS_PROFILE_UPDATED',
        targetType: 'Business',
        targetId: businessId,
        metadata: {
          previousSlug: currentBusiness.slug,
          newSlug: updatedBusiness.slug,
          updatedFields: Object.keys(input),
        },
      },
    });

    return updatedBusiness;
  });
}
