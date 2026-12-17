import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import { slugSchema } from '@/modules/admin/schemas';
import { isBusinessPubliclyEligible } from '@/modules/subscriptions/access-control';

export interface PublicMenuItem {
  id: string;
  nameEn: string;
  nameAm: string | null;
  descriptionEn: string | null;
  descriptionAm: string | null;
  ingredientsEn: string | null;
  ingredientsAm: string | null;
  price: string;
  currency: string;
  imageUrl: string | null;
  isAvailable: boolean;
  dietaryTags: string[];
  allergens: string[];
  isChefRecommended: boolean;
  specialLabelEn: string | null;
  specialLabelAm: string | null;
  specialPrice: string | null;
  availableFrom: string | null;
  availableUntil: string | null;
  optionGroups: Array<{
    id: string;
    nameEn: string;
    nameAm: string | null;
    selection: 'SINGLE' | 'MULTIPLE';
    isRequired: boolean;
    minSelections: number;
    maxSelections: number;
    options: Array<{
      id: string;
      nameEn: string;
      nameAm: string | null;
      priceDelta: string;
      isAvailable: boolean;
    }>;
  }>;
}

export interface PublicMenuCategory {
  nameEn: string;
  nameAm: string | null;
  descriptionEn: string | null;
  descriptionAm: string | null;
  items: PublicMenuItem[];
}

export interface PublicMenuLink {
  id: string;
  slug: string;
  nameEn: string;
  nameAm: string | null;
  type: string;
  isDefault: boolean;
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
    coverImageUrl: string | null;
    facebookUrl: string | null;
    instagramUrl: string | null;
    tiktokUrl: string | null;
    timeZone: string;
    slogan: string | null;
    brandPrimaryColor: string;
    brandSecondaryColor: string;
    brandAccentColor: string;
    brandFont: 'SANS' | 'SERIF' | 'MONO';
    defaultLocale: 'EN' | 'AM';
  };
  menu: {
    id: string;
    slug: string;
    nameEn: string;
    nameAm: string | null;
    type: string;
    currency: string;
    isDefault: boolean;
    availability: Array<{
      dayOfWeek: number;
      opensAt: string | null;
      closesAt: string | null;
      isClosed: boolean;
    }>;
  };
  availableMenus: PublicMenuLink[];
  categories: PublicMenuCategory[];
}

export type PublicMenuResolution =
  | { kind: 'menu'; menu: PublicMenu }
  | { kind: 'redirect'; slug: string; menuSlug?: string }
  | { kind: 'not-found' };

export async function resolvePublicMenu(
  rawSlug: string,
  rawMenuSlug?: string
): Promise<PublicMenuResolution> {
  const parsedSlug = slugSchema.safeParse(rawSlug);
  const parsedMenuSlug = rawMenuSlug === undefined
    ? undefined
    : slugSchema.safeParse(rawMenuSlug);
  if (!parsedSlug.success || (parsedMenuSlug && !parsedMenuSlug.success)) {
    return { kind: 'not-found' };
  }
  const menuSlug = parsedMenuSlug?.success ? parsedMenuSlug.data : undefined;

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
      coverImageUrl: true,
      facebookUrl: true,
      instagramUrl: true,
      tiktokUrl: true,
      timeZone: true,
      slogan: true,
      brandPrimaryColor: true,
      brandSecondaryColor: true,
      brandAccentColor: true,
      brandFont: true,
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
      return {
        kind: 'redirect',
        slug: previousSlug.business.slug,
        ...(menuSlug ? { menuSlug } : {}),
      };
    }

    return { kind: 'not-found' };
  }

  if (!(await isBusinessPubliclyEligible(business.id))) {
    return { kind: 'not-found' };
  }

  const menus = await prisma.menu.findMany({
      where: {
        businessId: business.id,
        isActive: true,
      },
      select: {
        id: true,
        slug: true,
        nameEn: true,
        nameAm: true,
        type: true,
        currency: true,
        isDefault: true,
        availability: {
          select: { dayOfWeek: true, opensAt: true, closesAt: true, isClosed: true },
          orderBy: { dayOfWeek: 'asc' },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  const selectedMenu = menuSlug
    ? menus.find((candidate) => candidate.slug === menuSlug)
    : menus.find((candidate) => candidate.isDefault);
  if (!selectedMenu) return { kind: 'not-found' };

  const categories = await prisma.menuCategory.findMany({
    where: {
      businessId: business.id,
      menuId: selectedMenu.id,
      isActive: true,
      isPublished: true,
      isVisible: true,
      archivedAt: null,
    },
    select: {
      id: true,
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
          id: true,
          nameEn: true,
          nameAm: true,
          descriptionEn: true,
          descriptionAm: true,
          price: true,
          currency: true,
          imageUrl: true,
          isAvailable: true,
          ingredientsEn: true,
          ingredientsAm: true,
          dietaryTags: true,
          allergens: true,
          isChefRecommended: true,
          specialLabelEn: true,
          specialLabelAm: true,
          specialPrice: true,
          availableFrom: true,
          availableUntil: true,
          optionGroups: {
            select: {
              id: true,
              nameEn: true,
              nameAm: true,
              selection: true,
              isRequired: true,
              minSelections: true,
              maxSelections: true,
              options: {
                where: { isAvailable: true },
                select: { id: true, nameEn: true, nameAm: true, priceDelta: true, isAvailable: true },
                orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
              },
            },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          },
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
        coverImageUrl: business.coverImageUrl,
        facebookUrl: business.facebookUrl,
        instagramUrl: business.instagramUrl,
        tiktokUrl: business.tiktokUrl,
        timeZone: business.timeZone,
        slogan: business.slogan,
        brandPrimaryColor: business.brandPrimaryColor,
        brandSecondaryColor: business.brandSecondaryColor,
        brandAccentColor: business.brandAccentColor,
        brandFont: business.brandFont,
        defaultLocale: business.defaultLocale,
      },
      menu: {
        id: selectedMenu.id,
        slug: selectedMenu.slug,
        nameEn: selectedMenu.nameEn,
        nameAm: selectedMenu.nameAm,
        type: selectedMenu.type,
        currency: selectedMenu.currency,
        isDefault: selectedMenu.isDefault,
        availability: selectedMenu.availability,
      },
      availableMenus: menus.map((candidate) => ({
        id: candidate.id,
        slug: candidate.slug,
        nameEn: candidate.nameEn,
        nameAm: candidate.nameAm,
        type: candidate.type,
        isDefault: candidate.isDefault,
      })),
      categories: categories.map((category) => ({
        nameEn: category.nameEn,
        nameAm: category.nameAm,
        descriptionEn: category.descriptionEn,
        descriptionAm: category.descriptionAm,
        items: category.items.map((item) => ({
          id: item.id,
          nameEn: item.nameEn,
          nameAm: item.nameAm,
          descriptionEn: item.descriptionEn,
          descriptionAm: item.descriptionAm,
          price: item.price.toString(),
          currency: item.currency,
          imageUrl: item.imageUrl,
          isAvailable: item.isAvailable,
          ingredientsEn: item.ingredientsEn,
          ingredientsAm: item.ingredientsAm,
          dietaryTags: item.dietaryTags,
          allergens: item.allergens,
          isChefRecommended: item.isChefRecommended,
          specialLabelEn: item.specialLabelEn,
          specialLabelAm: item.specialLabelAm,
          specialPrice: item.specialPrice?.toString() ?? null,
          availableFrom: item.availableFrom?.toISOString() ?? null,
          availableUntil: item.availableUntil?.toISOString() ?? null,
          optionGroups: item.optionGroups.map((group) => ({
            id: group.id,
            nameEn: group.nameEn,
            nameAm: group.nameAm,
            selection: group.selection,
            isRequired: group.isRequired,
            minSelections: group.minSelections,
            maxSelections: group.maxSelections,
            options: group.options.map((option) => ({
              id: option.id,
              nameEn: option.nameEn,
              nameAm: option.nameAm,
              priceDelta: option.priceDelta.toString(),
              isAvailable: option.isAvailable,
            })),
          })),
        })),
      })),
    },
  };
}
