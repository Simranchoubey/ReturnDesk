import { apiSuccess, handleApiError } from "@/lib/errors/app-error";
import { addNoteToRequest } from "@/lib/services/request-service";
import {
  createNoteSchema,
  parseJsonBody,
  parseUuidParam,
} from "@/lib/validation/request-schemas";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const validId = parseUuidParam(id);
    const rawBody = await parseJsonBody(request);
    const input = createNoteSchema.parse(rawBody);
    const note = await addNoteToRequest(validId, input);
    return apiSuccess(note, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
