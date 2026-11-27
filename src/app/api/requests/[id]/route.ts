import { apiSuccess, handleApiError } from "@/lib/errors/app-error";
import {
  getReturnRequestById,
  removeReturnRequest,
  updateReturnRequest,
} from "@/lib/services/request-service";
import {
  parseJsonBody,
  parseUuidParam,
  updateRequestSchema,
} from "@/lib/validation/request-schemas";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const validId = parseUuidParam(id);
    const requestRecord = await getReturnRequestById(validId);
    return apiSuccess(requestRecord);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const validId = parseUuidParam(id);
    const rawBody = await parseJsonBody(request);
    const input = updateRequestSchema.parse(rawBody);
    const updated = await updateReturnRequest(validId, input);
    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const validId = parseUuidParam(id);
    const removed = await removeReturnRequest(validId);
    return apiSuccess(removed);
  } catch (error) {
    return handleApiError(error);
  }
}
