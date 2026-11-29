import { describe, expect, it, vi, beforeEach } from 'vitest';

const findManyMock = vi.fn();
const findUniqueMock = vi.fn();

vi.mock('server-only', () => ({}));

vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    businessMembership: {
      findMany: (args: unknown) => findManyMock(args),
      findUnique: (args: unknown) => findUniqueMock(args),
    },
  }),
}));

const notFoundMock = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('next/navigation', () => ({
  notFound: () => notFoundMock(),
}));

import { getAccessibleBusinessesForUser, requireBusinessContext } from '@/modules/tenancy/tenancy';

describe('Tenancy service and authorization', () => {
  beforeEach(() => {
    findManyMock.mockReset();
    findUniqueMock.mockReset();
    notFoundMock.mockClear();
  });

  it('queries accessible businesses for a given user ID', async () => {
    const mockMemberships = [
      {
        id: 'mem-1',
        businessId: 'biz-1',
        userId: 'user-1',
        role: 'OWNER',
        business: {
          id: 'biz-1',
          slug: 'bistro-addis',
          nameEn: 'Bistro Addis',
          status: 'ACTIVE',
          memberships: [],
        },
      },
    ];

    findManyMock.mockResolvedValue(mockMemberships);

    const result = await getAccessibleBusinessesForUser('user-1');

    expect(findManyMock).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      include: {
        business: {
          include: {
            memberships: {
              where: { role: 'OWNER' },
              include: { user: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    expect(result).toEqual(mockMemberships);
  });

  it('returns business and membership context when user is authorized', async () => {
    const mockMembership = {
      id: 'mem-1',
      businessId: 'biz-1',
      userId: 'user-1',
      role: 'MANAGER',
      business: {
        id: 'biz-1',
        slug: 'bistro-addis',
        nameEn: 'Bistro Addis',
        status: 'ACTIVE',
        memberships: [],
      },
    };

    findUniqueMock.mockResolvedValue(mockMembership);

    const context = await requireBusinessContext('biz-1', 'user-1');

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: {
        businessId_userId: {
          businessId: 'biz-1',
          userId: 'user-1',
        },
      },
      include: {
        business: {
          include: {
            memberships: {
              where: { role: 'OWNER' },
              include: { user: true },
            },
          },
        },
      },
    });
    expect(context.role).toBe('MANAGER');
    expect(context.business.nameEn).toBe('Bistro Addis');
  });

  it('triggers notFound() when user has no membership in requested business (tenant isolation)', async () => {
    findUniqueMock.mockResolvedValue(null);

    await expect(requireBusinessContext('biz-unauthorized', 'user-1')).rejects.toThrow(
      'NEXT_NOT_FOUND'
    );
    expect(notFoundMock).toHaveBeenCalled();
  });
});
