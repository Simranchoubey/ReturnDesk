import { prisma } from "@/lib/db/prisma";
import { apiSuccess, handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return apiSuccess({ status: "ok", database: "connected" });
  } catch (error) {
    return handleApiError(error);
  }
}
