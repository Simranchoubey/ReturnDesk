import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL environment variable is required.")
    .refine(
      (val) => val.startsWith("postgres://") || val.startsWith("postgresql://"),
      "DATABASE_URL must be a valid PostgreSQL connection string."
    ),
});

let cachedEnv: z.infer<typeof envSchema> | null = null;

/**
 * Validates and returns required runtime environment variables.
 * Throws a clear error during startup or request execution if misconfigured.
 */
export function getEnv(): z.infer<typeof envSchema> {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    NODE_ENV: process.env.NODE_ENV || "development",
  });

  if (!parsed.success) {
    const messages = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Environment validation failed: ${messages}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
