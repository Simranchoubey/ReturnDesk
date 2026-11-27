import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  assertEditable,
  assertRemovable,
  assertValidTransition,
  EDITABLE_STATUSES,
  LIVE_STATUSES,
  REMOVABLE_STATUSES,
  validateApprovalResolution,
} from "@/lib/domain/return-rules";
import { ConflictError, NotFoundError } from "@/lib/errors/app-error";
import {
  type DashboardCounts,
  type DashboardStatsDto,
  type NoteDto,
  type PaginatedRequestsDto,
  type ReturnRequestDetailDto,
  type ReturnRequestDto,
  serializeNote,
  serializeReturnRequest,
  serializeReturnRequestDetail,
} from "@/lib/types/return-request";
import type {
  CreateNoteInput,
  CreateRequestInput,
  ListRequestsQuery,
  TransitionStatusInput,
  UpdateRequestInput,
} from "@/lib/validation/request-schemas";

async function generateNextReference(
  tx: Prisma.TransactionClient
): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ seq: bigint }>>`
    SELECT nextval('return_request_ref_seq')::bigint AS seq
  `;
  const seq = Number(rows[0]?.seq ?? 1);
  return `RD-${String(seq).padStart(5, "0")}`;
}

export async function createReturnRequest(
  input: CreateRequestInput
): Promise<ReturnRequestDto> {
  const existingLive = await prisma.returnRequest.findFirst({
    where: {
      orderId: input.orderId,
      itemId: input.itemId,
      removedAt: null,
      status: { in: [...LIVE_STATUSES] },
    },
    select: { id: true, reference: true, status: true },
  });

  if (existingLive) {
    throw new ConflictError(
      "DUPLICATE_LIVE_REQUEST",
      `An active return request (${existingLive.reference}, status ${existingLive.status}) already exists for order ${input.orderId} and item ${input.itemId}.`
    );
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const reference = await generateNextReference(tx);
      return tx.returnRequest.create({
        data: {
          reference,
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone,
          orderId: input.orderId,
          itemId: input.itemId,
          itemName: input.itemName,
          quantity: input.quantity,
          reason: input.reason,
          status: "OPEN",
        },
      });
    });

    return serializeReturnRequest(created);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictError(
        "DUPLICATE_LIVE_REQUEST",
        `An active return request already exists for order ${input.orderId} and item ${input.itemId}.`
      );
    }
    throw error;
  }
}

export async function listReturnRequests(
  query: ListRequestsQuery
): Promise<PaginatedRequestsDto> {
  const where: Prisma.ReturnRequestWhereInput = {
    removedAt: null,
  };

  if (query.status) {
    where.status = query.status;
  }

  if (query.reason) {
    where.reason = query.reason;
  }

  if (query.search) {
    where.OR = [
      { customerName: { contains: query.search, mode: "insensitive" } },
      { customerEmail: { contains: query.search, mode: "insensitive" } },
      { orderId: { contains: query.search, mode: "insensitive" } },
      { reference: { contains: query.search, mode: "insensitive" } },
    ];
  }

  // Ensure stable sorting by adding a unique secondary sort key (id)
  const orderBy: Prisma.ReturnRequestOrderByWithRelationInput[] = [
    { [query.sortBy]: query.sortOrder },
    { id: query.sortOrder },
  ];

  const skip = (query.page - 1) * query.limit;

  const [rows, total] = await Promise.all([
    prisma.returnRequest.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
    }),
    prisma.returnRequest.count({ where }),
  ]);

  const totalPages = total === 0 ? 1 : Math.ceil(total / query.limit);

  return {
    items: rows.map(serializeReturnRequest),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
      currentPage: query.page,
      pageSize: query.limit,
      totalMatchingRecords: total,
    },
  };
}

export async function getReturnRequestById(
  id: string
): Promise<ReturnRequestDetailDto> {
  const request = await prisma.returnRequest.findFirst({
    where: { id, removedAt: null },
    include: {
      notes: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!request) {
    throw new NotFoundError();
  }

  return serializeReturnRequestDetail(request);
}

export async function updateReturnRequest(
  id: string,
  input: UpdateRequestInput
): Promise<ReturnRequestDetailDto> {
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.returnRequest.findFirst({
        where: { id, removedAt: null },
      });

      if (!existing) {
        throw new NotFoundError();
      }

      assertEditable(existing.status);

      const nextOrderId = input.orderId ?? existing.orderId;
      const nextItemId = input.itemId ?? existing.itemId;

      if (nextOrderId !== existing.orderId || nextItemId !== existing.itemId) {
        const conflicting = await tx.returnRequest.findFirst({
          where: {
            id: { not: id },
            orderId: nextOrderId,
            itemId: nextItemId,
            removedAt: null,
            status: { in: [...LIVE_STATUSES] },
          },
          select: { reference: true, status: true },
        });

        if (conflicting) {
          throw new ConflictError(
            "DUPLICATE_LIVE_REQUEST",
            `An active return request (${conflicting.reference}, status ${conflicting.status}) already exists for order ${nextOrderId} and item ${nextItemId}.`
          );
        }
      }

      const updateResult = await tx.returnRequest.updateMany({
        where: {
          id,
          status: { in: [...EDITABLE_STATUSES] },
          removedAt: null,
        },
        data: {
          ...(input.customerName !== undefined && {
            customerName: input.customerName,
          }),
          ...(input.customerEmail !== undefined && {
            customerEmail: input.customerEmail,
          }),
          ...(input.customerPhone !== undefined && {
            customerPhone: input.customerPhone,
          }),
          ...(input.orderId !== undefined && { orderId: input.orderId }),
          ...(input.itemId !== undefined && { itemId: input.itemId }),
          ...(input.itemName !== undefined && { itemName: input.itemName }),
          ...(input.quantity !== undefined && { quantity: input.quantity }),
          ...(input.reason !== undefined && { reason: input.reason }),
        },
      });

      if (updateResult.count === 0) {
        const recheck = await tx.returnRequest.findUnique({ where: { id } });
        if (!recheck || recheck.removedAt !== null) {
          throw new NotFoundError();
        }
        assertEditable(recheck.status);
      }

      return tx.returnRequest.findUniqueOrThrow({
        where: { id },
        include: {
          notes: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
    });

    return serializeReturnRequestDetail(updated);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictError(
        "DUPLICATE_LIVE_REQUEST",
        "An active return request already exists for this order and item."
      );
    }
    throw error;
  }
}

export async function transitionReturnRequestStatus(
  id: string,
  input: TransitionStatusInput
): Promise<ReturnRequestDetailDto> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.returnRequest.findFirst({
      where: { id, removedAt: null },
    });

    if (!existing) {
      throw new NotFoundError();
    }

    assertValidTransition(existing.status, input.status);

    const validatedApproval = validateApprovalResolution({
      targetStatus: input.status,
      resolution: input.resolution,
      refundAmount: input.refundAmount,
    });

    const data: Prisma.ReturnRequestUpdateInput = {
      status: input.status,
    };

    if (input.status === "APPROVED") {
      data.resolution = validatedApproval.resolution;
      data.refundAmount =
        validatedApproval.refundAmount !== undefined &&
        validatedApproval.refundAmount !== null
          ? new Prisma.Decimal(validatedApproval.refundAmount.toFixed(2))
          : null;
    }

    const updateResult = await tx.returnRequest.updateMany({
      where: {
        id,
        status: existing.status,
        removedAt: null,
      },
      data,
    });

    if (updateResult.count === 0) {
      const recheck = await tx.returnRequest.findUnique({ where: { id } });
      if (!recheck || recheck.removedAt !== null) {
        throw new NotFoundError();
      }
      assertValidTransition(recheck.status, input.status);
    }

    return tx.returnRequest.findUniqueOrThrow({
      where: { id },
      include: {
        notes: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  });

  return serializeReturnRequestDetail(updated);
}

export async function removeReturnRequest(
  id: string
): Promise<{ id: string; reference: string; removedAt: string }> {
  const removed = await prisma.$transaction(async (tx) => {
    const existing = await tx.returnRequest.findFirst({
      where: { id, removedAt: null },
    });

    if (!existing) {
      throw new NotFoundError();
    }

    assertRemovable(existing.status);

    const updateResult = await tx.returnRequest.updateMany({
      where: {
        id,
        status: { in: [...REMOVABLE_STATUSES] },
        removedAt: null,
      },
      data: {
        removedAt: new Date(),
      },
    });

    if (updateResult.count === 0) {
      const recheck = await tx.returnRequest.findUnique({ where: { id } });
      if (!recheck || recheck.removedAt !== null) {
        throw new NotFoundError();
      }
      assertRemovable(recheck.status);
    }

    return tx.returnRequest.findUniqueOrThrow({
      where: { id },
      select: {
        id: true,
        reference: true,
        removedAt: true,
      },
    });
  });

  return {
    id: removed.id,
    reference: removed.reference,
    removedAt: (removed.removedAt ?? new Date()).toISOString(),
  };
}

export async function addNoteToRequest(
  id: string,
  input: CreateNoteInput
): Promise<NoteDto> {
  const note = await prisma.$transaction(async (tx) => {
    const existing = await tx.returnRequest.findFirst({
      where: { id, removedAt: null },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError();
    }

    return tx.note.create({
      data: {
        requestId: id,
        content: input.content,
      },
    });
  });

  return serializeNote(note);
}

export async function getDashboardStats(): Promise<DashboardStatsDto> {
  const [grouped, recent] = await Promise.all([
    prisma.returnRequest.groupBy({
      by: ["status"],
      where: { removedAt: null },
      _count: { _all: true },
    }),
    prisma.returnRequest.findMany({
      where: { removedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
    }),
  ]);

  const counts: DashboardCounts = {
    total: 0,
    OPEN: 0,
    IN_REVIEW: 0,
    APPROVED: 0,
    REJECTED: 0,
    COMPLETED: 0,
  };

  for (const row of grouped) {
    const count = row._count._all;
    counts[row.status] = count;
    counts.total += count;
  }

  return {
    counts,
    recentRequests: recent.map(serializeReturnRequest),
  };
}
