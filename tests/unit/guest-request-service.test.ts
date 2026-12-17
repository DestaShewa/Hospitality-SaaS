import { beforeEach, describe, expect, it, vi } from 'vitest';

const businessFindFirstMock = vi.fn();
const menuFindFirstMock = vi.fn();
const menuItemFindManyMock = vi.fn();
const guestRequestCreateMock = vi.fn();
const guestRequestFindUniqueMock = vi.fn();

vi.mock('server-only', () => ({}));

vi.mock('@/lib/db/prisma', () => ({
  getPrismaClient: () => ({
    business: { findFirst: businessFindFirstMock },
    menu: { findFirst: menuFindFirstMock },
    menuItem: { findMany: menuItemFindManyMock },
    guestRequest: {
      create: guestRequestCreateMock,
      findUnique: guestRequestFindUniqueMock,
    },
  }),
}));

vi.mock('@/modules/subscriptions/access-control', () => ({
  isBusinessPubliclyEligible: vi.fn().mockResolvedValue(true),
}));

import { submitPublicGuestRequest } from '@/modules/guest-requests/service';
import { guestRequestSchema } from '@/modules/guest-requests/schemas';

const businessId = '11111111-1111-4111-8111-111111111111';
const itemId = '22222222-2222-4222-8222-222222222222';
const groupId = '33333333-3333-4333-8333-333333333333';
const optionId = '44444444-4444-4444-8444-444444444444';
const submissionKey = '88888888-8888-4888-8888-888888888888';

describe('Guest request service', () => {
  beforeEach(() => {
    businessFindFirstMock.mockReset().mockResolvedValue({ id: businessId });
    menuFindFirstMock.mockReset().mockResolvedValue({
      id: '55555555-5555-4555-8555-555555555555',
      businessId,
      currency: 'ETB',
    });
    menuItemFindManyMock.mockReset();
    guestRequestFindUniqueMock.mockReset().mockResolvedValue(null);
    guestRequestCreateMock.mockReset().mockResolvedValue({
      id: '77777777-7777-4777-8777-777777777777',
      status: 'NEW',
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
    });
  });

  it('scopes an order to the active business menu and stores server-priced snapshots', async () => {
    menuItemFindManyMock.mockResolvedValue([
      {
        id: itemId,
        nameEn: 'Coffee',
        price: { toString: () => '150.00' },
        specialPrice: { toString: () => '120.00' },
        availableFrom: new Date('2025-12-01T00:00:00.000Z'),
        availableUntil: new Date('2026-12-31T23:59:59.000Z'),
        optionGroups: [
          {
            id: groupId,
            nameEn: 'Size',
            selection: 'SINGLE',
            isRequired: true,
            minSelections: 1,
            maxSelections: 1,
            options: [{ id: optionId, nameEn: 'Large', priceDelta: { toString: () => '30.00' } }],
          },
        ],
      },
    ]);

    const input = guestRequestSchema.parse({
      menuSlug: 'main-menu',
      submissionKey,
      type: 'ORDER',
      tableReference: 'T4',
      items: [{ menuItemId: itemId, quantity: 2, selectedOptionIds: [optionId] }],
    });
    const result = await submitPublicGuestRequest('addis-cafe', input, new Date('2026-04-01T12:00:00Z'));

    expect(menuFindFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          businessId,
          slug: 'main-menu',
          isActive: true,
        },
      })
    );
    expect(menuItemFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          businessId,
          isAvailable: true,
          category: expect.objectContaining({ menuId: '55555555-5555-4555-8555-555555555555' }),
        }),
      })
    );
    expect(guestRequestCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          businessId,
          menuId: '55555555-5555-4555-8555-555555555555',
          type: 'ORDER',
          totalAmount: '300.00',
          items: {
            create: [
              expect.objectContaining({
                menuItemId: itemId,
                name: 'Coffee',
                quantity: 2,
                unitPrice: '150.00',
                lineTotal: '300.00',
                selectedOptions: ['Size: Large'],
              }),
            ],
          },
        }),
      })
    );
    expect(result.id).toBe('77777777-7777-4777-8777-777777777777');
  });

  it('rejects missing required choices and does not create a request', async () => {
    menuItemFindManyMock.mockResolvedValue([
      {
        id: itemId,
        nameEn: 'Coffee',
        price: { toString: () => '150.00' },
        specialPrice: null,
        availableFrom: null,
        availableUntil: null,
        optionGroups: [
          {
            id: groupId,
            nameEn: 'Size',
            selection: 'SINGLE',
            isRequired: true,
            minSelections: 1,
            maxSelections: 1,
            options: [{ id: optionId, nameEn: 'Large', priceDelta: { toString: () => '30.00' } }],
          },
        ],
      },
    ]);
    const input = guestRequestSchema.parse({
      menuSlug: 'main-menu',
      submissionKey,
      type: 'ORDER',
      items: [{ menuItemId: itemId, quantity: 1 }],
    });

    await expect(submitPublicGuestRequest('addis-cafe', input)).rejects.toThrow(
      'Please choose the required options'
    );
    expect(guestRequestCreateMock).not.toHaveBeenCalled();
  });

  it('rejects an item that is no longer available', async () => {
    menuItemFindManyMock.mockResolvedValue([]);
    const input = guestRequestSchema.parse({
      menuSlug: 'main-menu',
      submissionKey,
      type: 'ORDER',
      items: [{ menuItemId: itemId, quantity: 1 }],
    });

    await expect(submitPublicGuestRequest('addis-cafe', input)).rejects.toThrow(
      'no longer available'
    );
    expect(guestRequestCreateMock).not.toHaveBeenCalled();
  });

  it('stores assistance requests without item lines or a total', async () => {
    const input = guestRequestSchema.parse({
      menuSlug: 'main-menu',
      submissionKey,
      type: 'ASSISTANCE',
      roomReference: '203',
      notes: 'Could someone help?',
    });

    await submitPublicGuestRequest('addis-cafe', input);

    expect(menuItemFindManyMock).not.toHaveBeenCalled();
    expect(guestRequestCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'ASSISTANCE',
          roomReference: '203',
          totalAmount: null,
          items: { create: [] },
        }),
      })
    );
  });

  it('returns the original request when an idempotency key is retried', async () => {
    const existing = {
      id: '99999999-9999-4999-8999-999999999999',
      status: 'NEW',
      createdAt: new Date('2026-03-01T10:00:00Z'),
    };
    guestRequestCreateMock.mockRejectedValue({ code: 'P2002' });
    guestRequestFindUniqueMock.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    const input = guestRequestSchema.parse({
      menuSlug: 'main-menu',
      submissionKey,
      type: 'ASSISTANCE',
    });

    await expect(submitPublicGuestRequest('addis-cafe', input)).resolves.toEqual(existing);
    expect(guestRequestFindUniqueMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          businessId_submissionKey: { businessId, submissionKey },
        },
      })
    );
  });
});
