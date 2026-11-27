import { z } from "zod";
import {
  REQUEST_STATUSES,
  RESOLUTION_TYPES,
  RETURN_REASONS,
  SORTABLE_FIELDS,
  type SortableField,
  type SortDirection,
} from "@/lib/domain/return-rules";
import { BadRequestError } from "@/lib/errors/app-error";

const trimmedString = (label: string, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be at most ${max} characters.`);

export const uuidSchema = z
  .string()
  .trim()
  .uuid("Request ID must be a valid UUID.");

export const returnReasonSchema = z.enum(
  RETURN_REASONS as [
    "DAMAGED",
    "WRONG_ITEM",
    "SIZE_ISSUE",
    "NOT_AS_DESCRIBED",
    "CHANGED_MIND",
  ],
  { error: "Invalid return reason." }
);

export const requestStatusSchema = z.enum(
  REQUEST_STATUSES as [
    "OPEN",
    "IN_REVIEW",
    "APPROVED",
    "REJECTED",
    "COMPLETED",
  ],
  { error: "Invalid request status." }
);

export const resolutionTypeSchema = z.enum(
  RESOLUTION_TYPES as ["REFUND", "REPLACEMENT", "STORE_CREDIT"],
  { error: "Invalid resolution type." }
);

export const createRequestSchema = z.object({
  customerName: trimmedString("Customer name", 150),
  customerEmail: z
    .string({ error: "Customer email is required." })
    .trim()
    .min(1, "Customer email is required.")
    .max(255, "Customer email must be at most 255 characters.")
    .email("Please provide a valid email address."),
  customerPhone: z
    .string({ error: "Customer phone is required." })
    .trim()
    .min(7, "Customer phone must be at least 7 characters.")
    .max(40, "Customer phone must be at most 40 characters.")
    .regex(
      /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]*$/,
      "Please provide a valid phone number (e.g. +1-555-0142)."
    ),
  orderId: trimmedString("Order ID", 100),
  itemId: trimmedString("Item ID", 100),
  itemName: trimmedString("Item name", 200),
  quantity: z
    .number({ error: "Quantity must be a whole number." })
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1.")
    .max(10000, "Quantity must be at most 10000."),
  reason: returnReasonSchema,
});

export const updateRequestSchema = createRequestSchema
  .partial()
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: "Provide at least one editable field to update.",
  });

export const transitionStatusSchema = z.object({
  status: requestStatusSchema,
  resolution: resolutionTypeSchema.nullable().optional(),
  refundAmount: z
    .number({ error: "Refund amount must be a valid number." })
    .finite("Refund amount must be a finite number.")
    .max(999999999.99, "Refund amount exceeds maximum allowed value.")
    .nullable()
    .optional(),
});

export const createNoteSchema = z.object({
  content: trimmedString("Note content", 2000),
});

export const listRequestsQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(150, "Search query is too long.")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  status: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined))
    .pipe(requestStatusSchema.optional()),
  reason: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined))
    .pipe(returnReasonSchema.optional()),
  sortBy: z
    .enum(
      SORTABLE_FIELDS as [
        "createdAt",
        "updatedAt",
        "reference",
        "status",
      ],
      { error: "Unsupported sort field." }
    )
    .default("createdAt"),
  sortOrder: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.enum(["asc", "desc"], { error: "Sort order must be asc or desc." }))
    .default("desc"),
  page: z.coerce
    .number({ error: "Page must be a positive integer." })
    .int("Page must be a positive integer.")
    .min(1, "Page must be at least 1.")
    .default(1),
  limit: z.coerce
    .number({ error: "Limit must be between 1 and 100." })
    .int("Limit must be a whole number.")
    .min(1, "Limit must be at least 1.")
    .max(100, "Limit must be at most 100.")
    .default(10),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type UpdateRequestInput = z.infer<typeof updateRequestSchema>;
export type TransitionStatusInput = z.infer<typeof transitionStatusSchema>;
export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type ListRequestsQuery = {
  search?: string;
  status?: z.infer<typeof requestStatusSchema>;
  reason?: z.infer<typeof returnReasonSchema>;
  sortBy: SortableField;
  sortOrder: SortDirection;
  page: number;
  limit: number;
};

export function parseUuidParam(rawId: string): string {
  const parsed = uuidSchema.safeParse(rawId);
  if (!parsed.success) {
    throw new BadRequestError("INVALID_ID", "Request ID must be a valid UUID.");
  }
  return parsed.data;
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BadRequestError(
      "INVALID_JSON",
      "Request body must contain valid JSON."
    );
  }
}
