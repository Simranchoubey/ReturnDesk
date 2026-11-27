/**
 * Next.js Server Lifecycle Instrumentation Hook
 * Runs once when the Node.js server starts up in production or development.
 * Validates required environment variables at startup.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getEnv } = await import("@/lib/env");
    try {
      getEnv();
    } catch (error) {
      console.error("[FATAL] Server startup environment validation failed:", error);
      throw error;
    }
  }
}
