import type {
  Note,
  RequestStatus,
  ResolutionType,
  ReturnReason,
  ReturnRequest,
} from "@prisma/client";

export interface NoteDto {
  id: string;
  requestId: string;
  content: string;
  createdAt: string;
}

export interface ReturnRequestDto {
  id: string;
  reference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  reason: ReturnReason;
  status: RequestStatus;
  resolution: ResolutionType | null;
  refundAmount: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnRequestDetailDto extends ReturnRequestDto {
  notes: NoteDto[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  // Aliases conforming to prompt terminology
  currentPage: number;
  pageSize: number;
  totalMatchingRecords: number;
}

export interface PaginatedRequestsDto {
  items: ReturnRequestDto[];
  pagination: PaginationMeta;
}

export interface DashboardCounts {
  total: number;
  OPEN: number;
  IN_REVIEW: number;
  APPROVED: number;
  REJECTED: number;
  COMPLETED: number;
}

export interface DashboardStatsDto {
  counts: DashboardCounts;
  recentRequests: ReturnRequestDto[];
}

export function serializeNote(note: Note): NoteDto {
  return {
    id: note.id,
    requestId: note.requestId,
    content: note.content,
    createdAt: note.createdAt.toISOString(),
  };
}

export function serializeReturnRequest(
  request: ReturnRequest
): ReturnRequestDto {
  return {
    id: request.id,
    reference: request.reference,
    customerName: request.customerName,
    customerEmail: request.customerEmail,
    customerPhone: request.customerPhone,
    orderId: request.orderId,
    itemId: request.itemId,
    itemName: request.itemName,
    quantity: request.quantity,
    reason: request.reason,
    status: request.status,
    resolution: request.resolution,
    refundAmount:
      request.refundAmount !== null
        ? Number(request.refundAmount.toFixed(2))
        : null,
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
  };
}

export function serializeReturnRequestDetail(
  request: ReturnRequest & { notes: Note[] }
): ReturnRequestDetailDto {
  return {
    ...serializeReturnRequest(request),
    notes: request.notes.map(serializeNote),
  };
}
