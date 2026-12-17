import { beforeEach, describe, expect, it, vi } from 'vitest';

const businessFindFirstMock = vi.fn();
const historyFindUniqueMock = vi.fn();
const categoryFindManyMock = vi.fn();
const menuFindManyMock = vi.fn();

vi.mock('server-only', () => ({}));

vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    business: { findFirst: businessFindFirstMock },
    businessSlugHistory: { findUnique: historyFindUniqueMock },
    menuCategory: { findMany: categoryFindManyMock },
    menu: { findMany: menuFindManyMock },
  }),
}));

import { resolvePublicMenu } from '@/modules/menu/public-menu-service';

describe('Public menu service', () => {
  const business = {
    id: 'business-internal-id',
    slug: 'addis-cafe',
    nameEn: 'Addis Cafe',
    nameAm: 'አዲስ ካፌ',
    descriptionEn: 'Coffee and more',
    descriptionAm: null,
    phone: '+251 11 123 4567',
    email: 'hello@example.com',
    whatsapp: null,
    website: 'https://example.com',
    facebookUrl: null,
    instagramUrl: null,
    tiktokUrl: null,
    addressEn: 'Bole Road',
    addressAm: null,
    city: 'Addis Ababa',
    country: 'Ethiopia',
    openingHoursText: 'Daily',
    timeZone: 'Africa/Addis_Ababa',
    logoUrl: null,
    coverImageUrl: null,
    slogan: 'Coffee, made well',
    brandPrimaryColor: '#183D32',
    brandSecondaryColor: '#F7F5EF',
    brandAccentColor: '#FDE68A',
    brandFont: 'SANS',
    defaultLocale: 'EN',
  };

  beforeEach(() => {
    businessFindFirstMock.mockReset();
    historyFindUniqueMock.mockReset();
    categoryFindManyMock.mockReset();
    menuFindManyMock.mockReset();
  });

  it('rejects malformed or reserved slugs before querying the database', async () => {
    await expect(resolvePublicMenu('bad$slug')).resolves.toEqual({ kind: 'not-found' });
    await expect(resolvePublicMenu('dashboard')).resolves.toEqual({ kind: 'not-found' });

    expect(businessFindFirstMock).not.toHaveBeenCalled();
    expect(historyFindUniqueMock).not.toHaveBeenCalled();
  });

  it('scopes an active business menu to published, visible, non-archived records', async () => {
    businessFindFirstMock.mockResolvedValue(business);
    menuFindManyMock.mockResolvedValue([
      {
        id: 'menu-1',
        slug: 'main',
        nameEn: 'Main Menu',
        nameAm: null,
        type: 'GENERAL',
        currency: 'ETB',
        isDefault: true,
        availability: [],
      },
    ]);
    categoryFindManyMock.mockResolvedValue([
      {
        nameEn: 'Coffee',
        nameAm: 'ቡና',
        descriptionEn: null,
        descriptionAm: null,
        items: [
          {
            id: 'item-1',
            nameEn: 'Macchiato',
            nameAm: 'ማኪያቶ',
            descriptionEn: 'Ethiopian classic',
            descriptionAm: null,
            price: { toString: () => '85.00' },
            currency: 'ETB',
            imageUrl: null,
            isAvailable: false,
            ingredientsEn: null,
            ingredientsAm: null,
            dietaryTags: [],
            allergens: [],
            isChefRecommended: false,
            specialLabelEn: null,
            specialLabelAm: null,
            specialPrice: null,
            availableFrom: null,
            availableUntil: null,
            optionGroups: [],
          },
        ],
      },
    ]);

    const result = await resolvePublicMenu('addis-cafe');

    expect(businessFindFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: 'addis-cafe', status: 'ACTIVE' },
        select: expect.not.objectContaining({
          memberships: expect.anything(),
          auditLogs: expect.anything(),
        }),
      })
    );
    expect(categoryFindManyMock).toHaveBeenCalledWith({
      where: {
        businessId: 'business-internal-id',
        menuId: 'menu-1',
        isActive: true,
        isPublished: true,
        isVisible: true,
        archivedAt: null,
      },
      select: expect.objectContaining({
        items: {
          where: {
            businessId: 'business-internal-id',
            isPublished: true,
            isVisible: true,
            archivedAt: null,
          },
          select: expect.any(Object),
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
      }),
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    expect(result).toEqual({
      kind: 'menu',
      menu: {
        business: {
          slug: 'addis-cafe',
          nameEn: 'Addis Cafe',
          nameAm: 'አዲስ ካፌ',
          descriptionEn: 'Coffee and more',
          descriptionAm: null,
          phone: '+251 11 123 4567',
          email: 'hello@example.com',
          whatsapp: null,
          website: 'https://example.com',
          facebookUrl: null,
          instagramUrl: null,
          tiktokUrl: null,
          addressEn: 'Bole Road',
          addressAm: null,
          city: 'Addis Ababa',
          country: 'Ethiopia',
          openingHoursText: 'Daily',
          timeZone: 'Africa/Addis_Ababa',
          logoUrl: null,
          coverImageUrl: null,
          slogan: 'Coffee, made well',
          brandPrimaryColor: '#183D32',
          brandSecondaryColor: '#F7F5EF',
          brandAccentColor: '#FDE68A',
          brandFont: 'SANS',
          defaultLocale: 'EN',
        },
        menu: {
          id: 'menu-1',
          slug: 'main',
          nameEn: 'Main Menu',
          nameAm: null,
          type: 'GENERAL',
          currency: 'ETB',
          isDefault: true,
          availability: [],
        },
        availableMenus: [
          {
            id: 'menu-1',
            slug: 'main',
            nameEn: 'Main Menu',
            nameAm: null,
            type: 'GENERAL',
            isDefault: true,
          },
        ],
        categories: [
          {
            nameEn: 'Coffee',
            nameAm: 'ቡና',
            descriptionEn: null,
            descriptionAm: null,
            items: [
              {
                id: 'item-1',
                nameEn: 'Macchiato',
                nameAm: 'ማኪያቶ',
                descriptionEn: 'Ethiopian classic',
                descriptionAm: null,
                price: '85.00',
                currency: 'ETB',
                imageUrl: null,
                isAvailable: false,
                ingredientsEn: null,
                ingredientsAm: null,
                dietaryTags: [],
                allergens: [],
                isChefRecommended: false,
                specialLabelEn: null,
                specialLabelAm: null,
                specialPrice: null,
                availableFrom: null,
                availableUntil: null,
                optionGroups: [],
              },
            ],
          },
        ],
      },
    });
  });

  it('redirects an old slug only when its business is active', async () => {
    businessFindFirstMock.mockResolvedValue(null);
    historyFindUniqueMock.mockResolvedValue({
      business: { slug: 'addis-cafe', status: 'ACTIVE' },
    });

    await expect(resolvePublicMenu('old-addis-cafe')).resolves.toEqual({
      kind: 'redirect',
      slug: 'addis-cafe',
    });

    historyFindUniqueMock.mockResolvedValue({
      business: { slug: 'addis-cafe', status: 'SUSPENDED' },
    });
    await expect(resolvePublicMenu('old-addis-cafe')).resolves.toEqual({ kind: 'not-found' });
    expect(categoryFindManyMock).not.toHaveBeenCalled();
  });

  it('uses only read queries for public menu access', async () => {
    businessFindFirstMock.mockResolvedValue(business);
    menuFindManyMock.mockResolvedValue([
      {
        id: 'menu-1',
        slug: 'main',
        nameEn: 'Main Menu',
        nameAm: null,
        type: 'GENERAL',
        currency: 'ETB',
        isDefault: true,
        availability: [],
      },
    ]);
    categoryFindManyMock.mockResolvedValue([]);

    await resolvePublicMenu('addis-cafe');

    expect(Object.keys(businessFindFirstMock.mock.calls[0][0])).toContain('where');
    expect(Object.keys(categoryFindManyMock.mock.calls[0][0])).toEqual(
      expect.arrayContaining(['where', 'select', 'orderBy'])
    );
    expect(historyFindUniqueMock).not.toHaveBeenCalled();
  });
});
