import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

export type ErrorCode =
  | "INVALID_JSON"
  | "INVALID_ID"
  | "VALIDATION_ERROR"
  | "INVALID_STATUS_TRANSITION"
  | "RESOLUTION_REQUIRED"
  | "REFUND_AMOUNT_REQUIRED"
  | "INVALID_REFUND_AMOUNT"
  | "REFUND_AMOUNT_NOT_ALLOWED"
  | "DUPLICATE_LIVE_REQUEST"
  | "REQUEST_ALREADY_DECIDED"
  | "REMOVAL_NOT_ALLOWED"
  | "REQUEST_NOT_FOUND"
  | "INTERNAL_SERVER_ERROR"
  // Backwards-compatible aliases
  | "INVALID_RESOLUTION"
  | "REQUEST_LOCKED"
  | "CANNOT_REMOVE_REQUEST";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: Record<string, string[]>;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class BadRequestError extends AppError {
  constructor(
    code: ErrorCode,
    message: string,
    details?: Record<string, string[]>
  ) {
    super(400, code, message, details);
    this.name = "BadRequestError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Return request was not found or has been removed.") {
    super(404, "REQUEST_NOT_FOUND", message);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends AppError {
  constructor(code: ErrorCode, message: string) {
    super(409, code, message);
    this.name = "ConflictError";
  }
}

export function apiSuccess<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ success: true, data }, { status });
}

export function apiError(
  statusCode: number,
  code: ErrorCode,
  message: string,
  details?: Record<string, string[]>
): NextResponse {
  const errorPayload: {
    code: ErrorCode;
    message: string;
    details?: Record<string, string[]>;
  } = {
    code,
    message,
  };

  if (details && Object.keys(details).length > 0) {
    errorPayload.details = details;
  }

  return NextResponse.json(
    {
      success: false,
      error: errorPayload,
    },
    { status: statusCode }
  );
}

function formatZodIssues(error: ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    if (!fieldErrors[key]) {
      fieldErrors[key] = [];
    }
    fieldErrors[key].push(issue.message);
  }
  return fieldErrors;
}

/**
 * Centralized error mapper for REST route handlers.
 * Ensures internal stack traces and SQL internals are never leaked to callers.
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return apiError(error.statusCode, error.code, error.message, error.details);
  }

  if (error instanceof ZodError) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Request validation failed.",
      formatZodIssues(error)
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return apiError(
        409,
        "DUPLICATE_LIVE_REQUEST",
        "An active return request already exists for this order and item."
      );
    }
    if (error.code === "P2025") {
      return apiError(
        404,
        "REQUEST_NOT_FOUND",
        "Return request was not found or has been removed."
      );
    }
  }

  console.error("[ReturnDesk API Error]", error);
  return apiError(
    500,
    "INTERNAL_SERVER_ERROR",
    "An unexpected server error occurred. Please try again."
  );
}
