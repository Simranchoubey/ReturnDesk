import type {
  RequestStatus,
  ResolutionType,
  ReturnReason,
} from "@prisma/client";
import { BadRequestError, ConflictError } from "@/lib/errors/app-error";

export const RETURN_REASONS: readonly ReturnReason[] = [
  "DAMAGED",
  "WRONG_ITEM",
  "SIZE_ISSUE",
  "NOT_AS_DESCRIBED",
  "CHANGED_MIND",
] as const;

export const REQUEST_STATUSES: readonly RequestStatus[] = [
  "OPEN",
  "IN_REVIEW",
  "APPROVED",
  "REJECTED",
  "COMPLETED",
] as const;

export const RESOLUTION_TYPES: readonly ResolutionType[] = [
  "REFUND",
  "REPLACEMENT",
  "STORE_CREDIT",
] as const;

export const LIVE_STATUSES: readonly RequestStatus[] = [
  "OPEN",
  "IN_REVIEW",
  "APPROVED",
] as const;

export const CLOSED_STATUSES: readonly RequestStatus[] = [
  "REJECTED",
  "COMPLETED",
] as const;

export const EDITABLE_STATUSES: readonly RequestStatus[] = [
  "OPEN",
  "IN_REVIEW",
] as const;

export const REMOVABLE_STATUSES: readonly RequestStatus[] = [
  "OPEN",
  "REJECTED",
] as const;

export const SORTABLE_FIELDS = [
  "createdAt",
  "updatedAt",
  "reference",
  "status",
] as const;

export type SortableField = (typeof SORTABLE_FIELDS)[number];
export type SortDirection = "asc" | "desc";

/**
 * BR-01: Centralized directed lifecycle transitions.
 */
export const ALLOWED_TRANSITIONS: Readonly<
  Record<RequestStatus, readonly RequestStatus[]>
> = {
  OPEN: ["IN_REVIEW"],
  IN_REVIEW: ["APPROVED", "REJECTED"],
  APPROVED: ["COMPLETED"],
  REJECTED: [],
  COMPLETED: [],
};

export const STATUS_LABELS: Readonly<Record<RequestStatus, string>> = {
  OPEN: "Open",
  IN_REVIEW: "In Review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  COMPLETED: "Completed",
};

export const REASON_LABELS: Readonly<Record<ReturnReason, string>> = {
  DAMAGED: "Damaged",
  WRONG_ITEM: "Wrong Item",
  SIZE_ISSUE: "Size Issue",
  NOT_AS_DESCRIBED: "Not As Described",
  CHANGED_MIND: "Changed Mind",
};

export const RESOLUTION_LABELS: Readonly<Record<ResolutionType, string>> = {
  REFUND: "Refund",
  REPLACEMENT: "Replacement",
  STORE_CREDIT: "Store Credit",
};

export function assertValidTransition(
  currentStatus: RequestStatus,
  targetStatus: RequestStatus
): void {
  const allowed = ALLOWED_TRANSITIONS[currentStatus];
  if (!allowed.includes(targetStatus)) {
    throw new ConflictError(
      "INVALID_STATUS_TRANSITION",
      `Cannot transition a request from ${currentStatus} to ${targetStatus}.`
    );
  }
}

export interface ApprovalValidationInput {
  targetStatus: RequestStatus;
  resolution?: ResolutionType | null;
  refundAmount?: number | null;
}

export interface ValidatedApprovalFields {
  resolution?: ResolutionType;
  refundAmount?: number | null;
}

/**
 * BR-02: Validates approval resolution & refund amount rules.
 */
export function validateApprovalResolution(
  input: ApprovalValidationInput
): ValidatedApprovalFields {
  if (input.targetStatus !== "APPROVED") {
    if (input.resolution !== undefined && input.resolution !== null) {
      throw new BadRequestError(
        "INVALID_RESOLUTION",
        `Resolution can only be set when moving a request to APPROVED.`
      );
    }
    if (input.refundAmount !== undefined && input.refundAmount !== null) {
      throw new BadRequestError(
        "INVALID_RESOLUTION",
        `Refund amount can only be set when approving a REFUND resolution.`
      );
    }
    return {};
  }

  if (!input.resolution) {
    throw new BadRequestError(
      "RESOLUTION_REQUIRED",
      "Approving a request requires a resolution of REFUND, REPLACEMENT, or STORE_CREDIT."
    );
  }

  if (input.resolution === "REFUND") {
    if (input.refundAmount === undefined || input.refundAmount === null) {
      throw new BadRequestError(
        "REFUND_AMOUNT_REQUIRED",
        "A refund amount is required when resolution is REFUND."
      );
    }
    if (!Number.isFinite(input.refundAmount) || input.refundAmount <= 0) {
      throw new BadRequestError(
        "INVALID_REFUND_AMOUNT",
        "Refund amount must be a positive number greater than zero."
      );
    }
    return {
      resolution: "REFUND",
      refundAmount: Math.round(input.refundAmount * 100) / 100,
    };
  }

  if (input.refundAmount !== undefined && input.refundAmount !== null) {
    throw new BadRequestError(
      "REFUND_AMOUNT_NOT_ALLOWED",
      `Refund amount must be null when resolution is ${input.resolution}.`
    );
  }

  return {
    resolution: input.resolution,
    refundAmount: null,
  };
}

/**
 * BR-04: Requests are locked for detail edits once decided.
 */
export function assertEditable(status: RequestStatus): void {
  if (!EDITABLE_STATUSES.includes(status)) {
    throw new ConflictError(
      "REQUEST_ALREADY_DECIDED",
      `Cannot edit customer or item details once a request is ${status}.`
    );
  }
}

/**
 * BR-05: Only OPEN and REJECTED requests may be soft-removed.
 */
export function assertRemovable(status: RequestStatus): void {
  if (!REMOVABLE_STATUSES.includes(status)) {
    throw new ConflictError(
      "REMOVAL_NOT_ALLOWED",
      `Requests in ${status} status cannot be removed from the desk. Only OPEN or REJECTED requests can be removed.`
    );
  }
}

export interface LegalActions {
  canStartReview: boolean;
  canApprove: boolean;
  canReject: boolean;
  canComplete: boolean;
  canEdit: boolean;
  canRemove: boolean;
  canAddNote: boolean;
}

export function getLegalActions(status: RequestStatus): LegalActions {
  return {
    canStartReview: status === "OPEN",
    canApprove: status === "IN_REVIEW",
    canReject: status === "IN_REVIEW",
    canComplete: status === "APPROVED",
    canEdit: EDITABLE_STATUSES.includes(status),
    canRemove: REMOVABLE_STATUSES.includes(status),
    canAddNote: true,
  };
}
