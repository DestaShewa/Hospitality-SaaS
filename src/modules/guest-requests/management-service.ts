import 'server-only';
import { getPrismaClient } from '@/lib/db/prisma';
import type { GuestRequestStatusInput } from './schemas';

export type GuestRequestStatus = 'NEW' | 'ACKNOWLEDGED' | 'COMPLETED' | 'CANCELLED';
export type GuestRequestStatusFilter = 'ALL' | GuestRequestStatus;

export class GuestRequestNotFoundError extends Error {
  constructor() {
    super('Guest request not found.');
    this.name = 'GuestRequestNotFoundError';
  }
}

export class GuestRequestStatusConflictError extends Error {
  constructor() {
    super('This request can no longer be moved to that status.');
    this.name = 'GuestRequestStatusConflictError';
  }
}

const allowedTransitions: Record<GuestRequestStatus, GuestRequestStatus[]> = {
  NEW: ['ACKNOWLEDGED', 'CANCELLED'],
  ACKNOWLEDGED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export async function getBusinessGuestRequests(
  businessId: string,
  status: GuestRequestStatusFilter,
  page: number
) {
  const prisma = getPrismaClient();
  const take = 25;
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const statusWhere = status === 'ALL' ? {} : { status };

  const [counts, requests, count] = await Promise.all([
    prisma.guestRequest.groupBy({
      by: ['status'],
      where: { businessId },
      _count: { _all: true },
    }),
    prisma.guestRequest.findMany({
      where: { businessId, ...statusWhere },
      orderBy: { createdAt: 'desc' },
      skip: (safePage - 1) * take,
      take,
      select: {
        id: true,
        type: true,
        status: true,
        guestName: true,
        tableReference: true,
        roomReference: true,
        notes: true,
        currency: true,
        totalAmount: true,
        createdAt: true,
        updatedAt: true,
        menu: { select: { nameEn: true } },
        items: {
          select: {
            id: true,
            name: true,
            quantity: true,
            selectedOptions: true,
            unitPrice: true,
            lineTotal: true,
          },
        },
      },
    }),
    prisma.guestRequest.count({ where: { businessId, ...statusWhere } }),
  ]);

  const summary = { total: 0, new: 0, acknowledged: 0, completed: 0, cancelled: 0 };
  for (const row of counts) {
    const size = row._count._all;
    summary.total += size;
    if (row.status === 'NEW') summary.new = size;
    if (row.status === 'ACKNOWLEDGED') summary.acknowledged = size;
    if (row.status === 'COMPLETED') summary.completed = size;
    if (row.status === 'CANCELLED') summary.cancelled = size;
  }

  return {
    summary,
    requests,
    pagination: {
      page: safePage,
      pageSize: take,
      total: count,
      totalPages: Math.max(1, Math.ceil(count / take)),
    },
  };
}

export async function updateBusinessGuestRequestStatus(
  businessId: string,
  requestId: string,
  userId: string,
  input: GuestRequestStatusInput
) {
  const prisma = getPrismaClient();
  return prisma.$transaction(async (tx) => {
    const existing = await tx.guestRequest.findFirst({
      where: { id: requestId, businessId },
      select: { id: true, status: true },
    });

    if (!existing) throw new GuestRequestNotFoundError();

    const currentStatus = existing.status as GuestRequestStatus;
    if (!allowedTransitions[currentStatus].includes(input.status)) {
      throw new GuestRequestStatusConflictError();
    }

    const changed = await tx.guestRequest.updateMany({
      where: { id: requestId, businessId, status: currentStatus },
      data: { status: input.status },
    });
    if (changed.count !== 1) throw new GuestRequestStatusConflictError();

    const updated = await tx.guestRequest.findFirst({
      where: { id: requestId, businessId },
      select: { id: true, status: true, updatedAt: true },
    });
    if (!updated) throw new GuestRequestNotFoundError();

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        businessId,
        action: 'GUEST_REQUEST_STATUS_UPDATED',
        targetType: 'GuestRequest',
        targetId: requestId,
        metadata: { from: currentStatus, to: updated.status },
      },
    });

    return updated;
  });
}
