import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import { isBusinessPubliclyEligible } from '@/modules/subscriptions/access-control';
import type { GuestRequestInput } from './schemas';

const MAX_AMOUNT_CENTS = 9_999_999_999n;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

export class GuestRequestUnavailableError extends Error {
  constructor() {
    super('This menu is not available for guest requests.');
    this.name = 'GuestRequestUnavailableError';
  }
}

export class GuestRequestValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GuestRequestValidationError';
  }
}

function decimalToCents(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole ?? '0') * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2));
}

function centsToDecimal(value: bigint): string {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

export async function submitPublicGuestRequest(
  businessSlug: string,
  input: GuestRequestInput,
  now = new Date()
) {
  const prisma = getPrismaClient();
  const business = await prisma.business.findFirst({
    where: { slug: businessSlug, status: 'ACTIVE' },
    select: { id: true },
  });
  if (!business || !(await isBusinessPubliclyEligible(business.id))) {
    throw new GuestRequestUnavailableError();
  }

  const existingRequest = await prisma.guestRequest.findUnique({
    where: {
      businessId_submissionKey: {
        businessId: business.id,
        submissionKey: input.submissionKey,
      },
    },
    select: { id: true, status: true, createdAt: true },
  });
  if (existingRequest) return existingRequest;

  const menu = await prisma.menu.findFirst({
    where: {
      businessId: business.id,
      slug: input.menuSlug,
      isActive: true,
    },
    select: {
      id: true,
      businessId: true,
      currency: true,
    },
  });
  if (!menu) throw new GuestRequestUnavailableError();

  const requestedItems =
    input.type === 'ORDER'
      ? await prisma.menuItem.findMany({
          where: {
            id: { in: input.items.map((item) => item.menuItemId) },
            businessId: business.id,
            isAvailable: true,
            isPublished: true,
            isVisible: true,
            archivedAt: null,
            category: {
              menuId: menu.id,
              isActive: true,
              isPublished: true,
              isVisible: true,
              archivedAt: null,
            },
          },
          select: {
            id: true,
            nameEn: true,
            price: true,
            specialPrice: true,
            availableFrom: true,
            availableUntil: true,
            optionGroups: {
              select: {
                id: true,
                nameEn: true,
                selection: true,
                isRequired: true,
                minSelections: true,
                maxSelections: true,
                options: {
                  where: { isAvailable: true },
                  select: { id: true, nameEn: true, priceDelta: true },
                },
              },
            },
          },
        })
      : [];

  if (requestedItems.length !== input.items.length) {
    throw new GuestRequestValidationError(
      'One or more selected items are no longer available. Refresh the menu and try again.'
    );
  }

  const menuItemsById = new Map(requestedItems.map((item) => [item.id, item]));
  const orderLines = input.items.map((requestedLine) => {
    const item = menuItemsById.get(requestedLine.menuItemId);
    if (!item) {
      throw new GuestRequestValidationError(
        'One or more selected items are no longer available. Refresh the menu and try again.'
      );
    }

    const selectedOptionIds = new Set(requestedLine.selectedOptionIds);
    const optionIds = new Set(item.optionGroups.flatMap((group) => group.options.map((option) => option.id)));
    if ([...selectedOptionIds].some((id) => !optionIds.has(id))) {
      throw new GuestRequestValidationError(
        `Some choices for ${item.nameEn} are unavailable. Refresh the menu and try again.`
      );
    }

    let unitPriceCents =
      item.specialPrice !== null &&
      (!item.availableFrom || item.availableFrom <= now) &&
      (!item.availableUntil || item.availableUntil > now)
        ? decimalToCents(item.specialPrice.toString())
        : decimalToCents(item.price.toString());
    const optionLabels: string[] = [];

    for (const group of item.optionGroups) {
      const selectedOptions = group.options.filter((option) => selectedOptionIds.has(option.id));
      const count = selectedOptions.length;
      const maximum = group.selection === 'SINGLE' ? 1 : group.maxSelections;
      const minimum = group.isRequired ? Math.max(group.minSelections, 1) : group.minSelections;
      if (count < minimum || count > maximum) {
        throw new GuestRequestValidationError(
          `Please choose the required options for ${item.nameEn} and try again.`
        );
      }

      for (const option of selectedOptions) {
        unitPriceCents += decimalToCents(option.priceDelta.toString());
        optionLabels.push(`${group.nameEn}: ${option.nameEn}`);
      }
    }

    if (unitPriceCents > MAX_AMOUNT_CENTS) {
      throw new GuestRequestValidationError('The selected item price is outside the supported range.');
    }

    const lineTotalCents = unitPriceCents * BigInt(requestedLine.quantity);
    return {
      menuItemId: item.id,
      name: item.nameEn,
      quantity: requestedLine.quantity,
      selectedOptions: optionLabels,
      unitPrice: centsToDecimal(unitPriceCents),
      lineTotal: centsToDecimal(lineTotalCents),
      lineTotalCents,
    };
  });

  const totalAmountCents = orderLines.reduce((total, item) => total + item.lineTotalCents, 0n);
  if (totalAmountCents > MAX_AMOUNT_CENTS) {
    throw new GuestRequestValidationError('The order total is outside the supported range.');
  }

  try {
    return await prisma.guestRequest.create({
      data: {
        businessId: business.id,
        menuId: menu.id,
        submissionKey: input.submissionKey,
        type: input.type,
        guestName: input.guestName || null,
        tableReference: input.tableReference || null,
        roomReference: input.roomReference || null,
        notes: input.notes || null,
        currency: menu.currency,
        totalAmount: input.type === 'ORDER' ? centsToDecimal(totalAmountCents) : null,
        items: {
          create: orderLines.map((line) => ({
            menuItemId: line.menuItemId,
            name: line.name,
            quantity: line.quantity,
            selectedOptions: line.selectedOptions,
            unitPrice: line.unitPrice,
            lineTotal: line.lineTotal,
          })),
        },
      },
      select: { id: true, status: true, createdAt: true },
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;

    const existing = await prisma.guestRequest.findUnique({
      where: {
        businessId_submissionKey: {
          businessId: business.id,
          submissionKey: input.submissionKey,
        },
      },
      select: { id: true, status: true, createdAt: true },
    });
    if (existing) return existing;
    throw error;
  }
}
