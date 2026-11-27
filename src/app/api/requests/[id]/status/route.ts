import { apiSuccess, handleApiError } from "@/lib/errors/app-error";
import { transitionReturnRequestStatus } from "@/lib/services/request-service";
import {
  parseJsonBody,
  parseUuidParam,
  transitionStatusSchema,
} from "@/lib/validation/request-schemas";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const validId = parseUuidParam(id);
    const rawBody = await parseJsonBody(request);
    const input = transitionStatusSchema.parse(rawBody);
    const updated = await transitionReturnRequestStatus(validId, input);
    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
