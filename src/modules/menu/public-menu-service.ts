import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import { slugSchema } from '@/modules/admin/schemas';
import { isBusinessPubliclyEligible } from '@/modules/subscriptions/access-control';

export interface PublicMenuItem {
  nameEn: string;
  nameAm: string | null;
  descriptionEn: string | null;
  descriptionAm: string | null;
  price: string;
  currency: string;
  imageUrl: string | null;
  isAvailable: boolean;
}

export interface PublicMenuCategory {
  nameEn: string;
  nameAm: string | null;
  descriptionEn: string | null;
  descriptionAm: string | null;
  items: PublicMenuItem[];
}

export interface PublicMenu {
  business: {
    slug: string;
    nameEn: string;
    nameAm: string | null;
    descriptionEn: string | null;
    descriptionAm: string | null;
    phone: string | null;
    email: string | null;
    whatsapp: string | null;
    website: string | null;
    addressEn: string | null;
    addressAm: string | null;
    city: string | null;
    country: string | null;
    openingHoursText: string | null;
    logoUrl: string | null;
    defaultLocale: 'EN' | 'AM';
  };
  categories: PublicMenuCategory[];
}

export type PublicMenuResolution =
  | { kind: 'menu'; menu: PublicMenu }
  | { kind: 'redirect'; slug: string }
  | { kind: 'not-found' };

export async function resolvePublicMenu(rawSlug: string): Promise<PublicMenuResolution> {
  const parsedSlug = slugSchema.safeParse(rawSlug);
  if (!parsedSlug.success) {
    return { kind: 'not-found' };
  }

  const prisma = getPrismaClient();
  const business = await prisma.business.findFirst({
    where: { slug: parsedSlug.data, status: 'ACTIVE' },
    select: {
      id: true,
      slug: true,
      nameEn: true,
      nameAm: true,
      descriptionEn: true,
      descriptionAm: true,
      phone: true,
      email: true,
      whatsapp: true,
      website: true,
      addressEn: true,
      addressAm: true,
      city: true,
      country: true,
      openingHoursText: true,
      logoUrl: true,
      defaultLocale: true,
    },
  });

  if (!business) {
    const previousSlug = await prisma.businessSlugHistory.findUnique({
      where: { slug: parsedSlug.data },
      select: {
        business: {
          select: { slug: true, status: true },
        },
      },
    });

    if (previousSlug?.business.status === 'ACTIVE') {
      return { kind: 'redirect', slug: previousSlug.business.slug };
    }

    return { kind: 'not-found' };
  }

  if (!(await isBusinessPubliclyEligible(business.id))) {
    return { kind: 'not-found' };
  }

  const categories = await prisma.menuCategory.findMany({
    where: {
      businessId: business.id,
      isActive: true,
      isPublished: true,
      isVisible: true,
      archivedAt: null,
    },
    select: {
      nameEn: true,
      nameAm: true,
      descriptionEn: true,
      descriptionAm: true,
      items: {
        where: {
          businessId: business.id,
          isPublished: true,
          isVisible: true,
          archivedAt: null,
        },
        select: {
          nameEn: true,
          nameAm: true,
          descriptionEn: true,
          descriptionAm: true,
          price: true,
          currency: true,
          imageUrl: true,
          isAvailable: true,
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });

  return {
    kind: 'menu',
    menu: {
      business: {
        slug: business.slug,
        nameEn: business.nameEn,
        nameAm: business.nameAm,
        descriptionEn: business.descriptionEn,
        descriptionAm: business.descriptionAm,
        phone: business.phone,
        email: business.email,
        whatsapp: business.whatsapp,
        website: business.website,
        addressEn: business.addressEn,
        addressAm: business.addressAm,
        city: business.city,
        country: business.country,
        openingHoursText: business.openingHoursText,
        logoUrl: business.logoUrl,
        defaultLocale: business.defaultLocale,
      },
      categories: categories.map((category) => ({
        nameEn: category.nameEn,
        nameAm: category.nameAm,
        descriptionEn: category.descriptionEn,
        descriptionAm: category.descriptionAm,
        items: category.items.map((item) => ({
          nameEn: item.nameEn,
          nameAm: item.nameAm,
          descriptionEn: item.descriptionEn,
          descriptionAm: item.descriptionAm,
          price: item.price.toString(),
          currency: item.currency,
          imageUrl: item.imageUrl,
          isAvailable: item.isAvailable,
        })),
      })),
    },
  };
}
