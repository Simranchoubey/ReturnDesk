import { apiSuccess, handleApiError } from "@/lib/errors/app-error";
import { getDashboardStats } from "@/lib/services/request-service";

export async function GET() {
  try {
    const stats = await getDashboardStats();
    return apiSuccess(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
