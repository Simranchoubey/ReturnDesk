import { apiSuccess, handleApiError } from "@/lib/errors/app-error";
import {
  createReturnRequest,
  listReturnRequests,
} from "@/lib/services/request-service";
import {
  createRequestSchema,
  listRequestsQuerySchema,
  parseJsonBody,
} from "@/lib/validation/request-schemas";

export async function POST(request: Request) {
  try {
    const rawBody = await parseJsonBody(request);
    const input = createRequestSchema.parse(rawBody);
    const created = await createReturnRequest(input);
    return apiSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawQuery = {
      search: searchParams.get("search") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      reason: searchParams.get("reason") ?? undefined,
      sortBy: searchParams.get("sortBy") ?? undefined,
      sortOrder: searchParams.get("sortOrder") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    };

    const query = listRequestsQuerySchema.parse(rawQuery);
    const result = await listReturnRequests(query);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
