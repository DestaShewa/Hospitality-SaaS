import { beforeEach, describe, expect, it, vi } from 'vitest';

const businessFindUnique = vi.fn();
const businessUpdate = vi.fn();
const auditCreate = vi.fn();
const transaction = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    business: { findUnique: businessFindUnique },
    $transaction: transaction,
  }),
}));

import { updatePlatformBusinessBrand } from '@/modules/admin/service';

describe('Platform business brand management', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('persists business category and customer-facing brand fields with an audit event', async () => {
    businessFindUnique.mockResolvedValue({ id: 'business-id' });
    const updatedBrand = {
      id: 'business-id',
      businessType: 'Cafe',
      logoUrl: 'https://example.test/logo.png',
      slogan: 'Coffee, made well',
      brandPrimaryColor: '#123456',
      brandSecondaryColor: '#654321',
      brandAccentColor: '#ABCDEF',
      brandFont: 'SERIF',
    };
    businessUpdate.mockResolvedValue(updatedBrand);
    transaction.mockImplementation(async (callback) =>
      callback({
        business: { update: businessUpdate },
        auditLog: { create: auditCreate },
      })
    );

    await expect(
      updatePlatformBusinessBrand(
        '00000000-0000-4000-8000-000000000001',
        'admin-id',
        {
          businessType: 'Cafe',
          logoUrl: 'https://example.test/logo.png',
          slogan: 'Coffee, made well',
          brandPrimaryColor: '#123456',
          brandSecondaryColor: '#654321',
          brandAccentColor: '#ABCDEF',
          brandFont: 'SERIF',
        }
      )
    ).resolves.toEqual(updatedBrand);

    expect(businessUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          businessType: 'Cafe',
          slogan: 'Coffee, made well',
          brandFont: 'SERIF',
        }),
      })
    );
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorUserId: 'admin-id',
          action: 'PLATFORM_BUSINESS_BRANDING_UPDATED',
        }),
      })
    );
  });
});
