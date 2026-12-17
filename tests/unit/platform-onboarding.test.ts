import { beforeEach, describe, expect, it, vi } from 'vitest';

const getCurrentSessionMock = vi.fn();
const mockPrisma = {
  business: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  account: {
    create: vi.fn(),
  },
  businessMembership: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
};

vi.mock('server-only', () => ({}));

vi.mock('@/lib/env', () => ({
  getAuthEnv: () => ({
    NODE_ENV: 'test',
    BETTER_AUTH_SECRET: 'test-secret-with-more-than-32-characters-value',
    authBaseUrl: 'http://localhost:3000',
    trustedOrigins: ['http://localhost:3000'],
  }),
}));

vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => mockPrisma,
}));

vi.mock('@/modules/auth/session', () => ({
  getCurrentSession: (headers?: Headers) => getCurrentSessionMock(headers),
}));

import { GET as listBusinessesHandler, POST as createBusinessHandler } from '@/app/api/platform/businesses/route';
import { GET as lookupOwnerHandler } from '@/app/api/platform/owners/lookup/route';
import {
  createBusinessWithOwner,
  PlatformConflictError,
  PlatformValidationError,
} from '@/modules/admin/service';

function makeAdminSession() {
  return {
    session: { id: 'sess-admin', userId: 'admin-1', expiresAt: new Date() },
    user: {
      id: 'admin-1',
      email: 'admin@hospitality.et',
      name: 'Platform Admin',
      emailVerified: true,
      image: null,
      isPlatformAdmin: true,
    },
  };
}

describe('Platform onboarding service & API routes', () => {
  beforeEach(() => {
    getCurrentSessionMock.mockReset();
    mockPrisma.business.findUnique.mockReset();
    mockPrisma.business.findMany.mockReset();
    mockPrisma.business.create.mockReset();
    mockPrisma.user.findUnique.mockReset();
    mockPrisma.user.create.mockReset();
    mockPrisma.account.create.mockReset();
    mockPrisma.businessMembership.create.mockReset();
    mockPrisma.$transaction.mockReset();
  });

  it('rejects unauthenticated and non-admin callers on GET and POST /api/platform/businesses', async () => {
    getCurrentSessionMock.mockResolvedValue(null);

    const getUnauth = await listBusinessesHandler(
      new Request('http://localhost:3000/api/platform/businesses')
    );
    expect(getUnauth.status).toBe(401);

    const postUnauth = await createBusinessHandler(
      new Request('http://localhost:3000/api/platform/businesses', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
        body: JSON.stringify({}),
      })
    );
    expect(postUnauth.status).toBe(401);

    getCurrentSessionMock.mockResolvedValue({
      session: { id: 'sess-user', userId: 'user-1', expiresAt: new Date() },
      user: {
        id: 'user-1',
        email: 'owner@cafe.et',
        name: 'Regular Owner',
        emailVerified: true,
        image: null,
        isPlatformAdmin: false,
      },
    });

    const postForbidden = await createBusinessHandler(
      new Request('http://localhost:3000/api/platform/businesses', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
        body: JSON.stringify({}),
      })
    );
    expect(postForbidden.status).toBe(403);

    const lookupForbidden = await lookupOwnerHandler(
      new Request('http://localhost:3000/api/platform/owners/lookup?email=a@b.com')
    );
    expect(lookupForbidden.status).toBe(403);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('blocks cross-origin POST requests before touching auth or database', async () => {
    const response = await createBusinessHandler(
      new Request('http://localhost:3000/api/platform/businesses', {
        method: 'POST',
        headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
        body: JSON.stringify({}),
      })
    );

    expect(response.status).toBe(403);
    expect(getCurrentSessionMock).not.toHaveBeenCalled();
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('creates new non-admin owner user, credential account, business, and OWNER membership atomically', async () => {
    mockPrisma.business.findUnique.mockResolvedValue(null);
    mockPrisma.user.findUnique.mockResolvedValue(null);

    const tx = {
      business: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: 'biz-uuid-1',
          slug: 'kaldis-bole',
          nameEn: 'Kaldis Bole',
          nameAm: null,
          descriptionEn: 'Espresso bar',
          hospitalityType: 'CAFE',
          phone: '+251110000000',
          addressEn: 'Bole',
          defaultLocale: 'EN',
          status: 'ACTIVE',
          createdAt: new Date('2026-11-28T10:00:00.000Z'),
        }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: data.id,
          name: data.name,
          email: data.email,
        })),
      },
      account: {
        create: vi.fn().mockResolvedValue({ id: 'acc-1' }),
      },
      businessMembership: {
        create: vi.fn().mockResolvedValue({ id: 'mem-1' }),
      },
      menu: {
        create: vi.fn().mockResolvedValue({ id: 'menu-1' }),
      },
    };

    mockPrisma.$transaction.mockImplementation(async (callback: (arg: typeof tx) => unknown) =>
      callback(tx)
    );

    const hashSpy = vi.fn(async (plain: string) => `scrypt:${plain.length}:hashed-value`);

    const result = await createBusinessWithOwner(
      {
        nameEn: 'Kaldis Bole',
        businessType: 'Cafe',
        hospitalityType: 'CAFE',
        slug: 'Kaldis Bole',
        logoUrl: 'https://example.test/kaldis-logo.png',
        slogan: 'Coffee, made well',
        brandPrimaryColor: '#123456',
        brandSecondaryColor: '#654321',
        brandAccentColor: '#ABCDEF',
        brandFont: 'SERIF',
        descriptionEn: 'Espresso bar',
        phone: '+251110000000',
        addressEn: 'Bole',
        defaultLocale: 'EN',
        status: 'ACTIVE',
        ownerEmail: 'NEW.OWNER@Kaldis.ET',
        ownerName: 'Dawit Mekonnen',
        ownerPassword: 'OwnerPassword123!',
      },
      {
        prisma: mockPrisma as never,
        hashPasswordFn: hashSpy,
      }
    );

    expect(hashSpy).toHaveBeenCalledWith('OwnerPassword123!');
    expect(tx.business.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          businessType: 'Cafe',
          hospitalityType: 'CAFE',
          logoUrl: 'https://example.test/kaldis-logo.png',
          slogan: 'Coffee, made well',
          brandPrimaryColor: '#123456',
          brandSecondaryColor: '#654321',
          brandAccentColor: '#ABCDEF',
          brandFont: 'SERIF',
        }),
      })
    );
    expect(tx.menu.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          businessId: 'biz-uuid-1',
          slug: 'main',
          isDefault: true,
        }),
      })
    );
    expect(tx.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'new.owner@kaldis.et',
          name: 'Dawit Mekonnen',
          isPlatformAdmin: false,
        }),
      })
    );
    expect(tx.account.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          providerId: 'credential',
          password: expect.not.stringContaining('OwnerPassword123!'),
        }),
      })
    );
    expect(tx.businessMembership.create).toHaveBeenCalledWith({
      data: {
        businessId: 'biz-uuid-1',
        userId: result.owner.id,
        role: 'OWNER',
      },
    });

    expect(result.owner.createdNewAccount).toBe(true);
    expect('password' in result.owner).toBe(false);
    expect('passwordHash' in result.owner).toBe(false);
  });

  it('assigns an existing user as OWNER without creating duplicate user/account or changing password', async () => {
    mockPrisma.business.findUnique.mockResolvedValue(null);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'existing-user-1',
      name: 'Existing Owner',
      email: 'existing@cafe.et',
    });

    const tx = {
      business: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: 'biz-uuid-2',
          slug: 'second-branch',
          nameEn: 'Second Branch',
          nameAm: null,
          descriptionEn: null,
          hospitalityType: 'OTHER',
          phone: null,
          addressEn: null,
          defaultLocale: 'EN',
          status: 'DRAFT',
          createdAt: new Date('2026-11-28T11:00:00.000Z'),
        }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'existing-user-1',
          name: 'Existing Owner',
          email: 'existing@cafe.et',
        }),
        create: vi.fn(),
      },
      account: {
        create: vi.fn(),
      },
      businessMembership: {
        create: vi.fn().mockResolvedValue({ id: 'mem-2' }),
      },
      menu: {
        create: vi.fn().mockResolvedValue({ id: 'menu-2' }),
      },
    };

    mockPrisma.$transaction.mockImplementation(async (callback: (arg: typeof tx) => unknown) =>
      callback(tx)
    );

    const hashSpy = vi.fn();

    const result = await createBusinessWithOwner(
      {
        nameEn: 'Second Branch',
        businessType: 'Cafe',
        slug: 'second-branch',
        ownerEmail: 'EXISTING@CAFE.ET',
        ownerName: '',
      },
      {
        prisma: mockPrisma as never,
        hashPasswordFn: hashSpy,
      }
    );

    expect(hashSpy).not.toHaveBeenCalled();
    expect(tx.user.create).not.toHaveBeenCalled();
    expect(tx.account.create).not.toHaveBeenCalled();
    expect(tx.businessMembership.create).toHaveBeenCalledWith({
      data: {
        businessId: 'biz-uuid-2',
        userId: 'existing-user-1',
        role: 'OWNER',
      },
    });
    expect(result.owner).toEqual({
      id: 'existing-user-1',
      name: 'Existing Owner',
      email: 'existing@cafe.et',
      createdNewAccount: false,
    });
  });

  it('rejects duplicate slug with 409 Conflict and missing new owner password with 400', async () => {
    mockPrisma.business.findUnique.mockResolvedValue({ id: 'existing-biz' });

    await expect(
      createBusinessWithOwner(
        {
          nameEn: 'Duplicate Cafe',
          businessType: 'Cafe',
          slug: 'existing-slug',
          ownerEmail: 'new@cafe.et',
          ownerName: 'Owner',
          ownerPassword: 'Password123!',
        },
        { prisma: mockPrisma as never }
      )
    ).rejects.toBeInstanceOf(PlatformConflictError);

    mockPrisma.business.findUnique.mockResolvedValue(null);
    mockPrisma.user.findUnique.mockResolvedValue(null);

    await expect(
      createBusinessWithOwner(
        {
          nameEn: 'Fresh Cafe',
          businessType: 'Cafe',
          slug: 'fresh-cafe',
          ownerEmail: 'new@cafe.et',
          ownerName: 'Owner',
        },
        { prisma: mockPrisma as never }
      )
    ).rejects.toBeInstanceOf(PlatformValidationError);

    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('maps Prisma P2002 race condition errors on POST /api/platform/businesses to 409', async () => {
    getCurrentSessionMock.mockResolvedValue(makeAdminSession());
    mockPrisma.business.findUnique.mockResolvedValue(null);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'existing-1',
      name: 'Existing',
      email: 'owner@cafe.et',
    });
    mockPrisma.$transaction.mockRejectedValue({
      code: 'P2002',
      meta: { target: ['slug'] },
    });

    const response = await createBusinessHandler(
      new Request('http://localhost:3000/api/platform/businesses', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
        body: JSON.stringify({
          nameEn: 'Race Cafe',
          businessType: 'Cafe',
          slug: 'race-cafe',
          ownerEmail: 'owner@cafe.et',
          ownerName: 'Existing',
        }),
      })
    );

    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: string; field?: string };
    expect(body.field).toBe('slug');
    expect(body.error).toMatch(/slug already exists/i);
  });
});
