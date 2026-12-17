import { describe, expect, it } from 'vitest';
import { guestRequestSchema } from '@/modules/guest-requests/schemas';

const itemId = '11111111-1111-4111-8111-111111111111';
const submissionKey = '22222222-2222-4222-8222-222222222222';

describe('Guest request validation', () => {
  it('requires items for an order but permits assistance without items', () => {
    expect(
      guestRequestSchema.safeParse({ menuSlug: 'main-menu', submissionKey, type: 'ORDER', items: [] }).success
    ).toBe(false);
    expect(
      guestRequestSchema.safeParse({ menuSlug: 'main-menu', submissionKey, type: 'ASSISTANCE', items: [] }).success
    ).toBe(true);
  });

  it('rejects duplicate item lines and assistance payloads containing items', () => {
    const line = { menuItemId: itemId, quantity: 1 };
    expect(
      guestRequestSchema.safeParse({
        menuSlug: 'main-menu',
        submissionKey,
        type: 'ORDER',
        items: [line, line],
      }).success
    ).toBe(false);
    expect(
      guestRequestSchema.safeParse({
        menuSlug: 'main-menu',
        submissionKey,
        type: 'ASSISTANCE',
        items: [line],
      }).success
    ).toBe(false);
  });

  it('bounds quantities and total requested units', () => {
    expect(
      guestRequestSchema.safeParse({
        menuSlug: 'main-menu',
        submissionKey,
        type: 'ORDER',
        items: [{ menuItemId: itemId, quantity: 21 }],
      }).success
    ).toBe(false);
  });
});
