import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL environment variable is required.")
    .refine(
      (val) => val.startsWith("postgres://") || val.startsWith("postgresql://"),
      "DATABASE_URL must be a valid PostgreSQL connection string."
    ),
  DIRECT_URL: z
    .string()
    .min(1, "DIRECT_URL must not be empty if provided.")
    .refine(
      (val) => val.startsWith("postgres://") || val.startsWith("postgresql://"),
      "DIRECT_URL must be a valid PostgreSQL connection string."
    )
    .optional(),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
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
    DIRECT_URL: process.env.DIRECT_URL || undefined,
    NODE_ENV: process.env.NODE_ENV || "development",
  });

  if (!parsed.success) {
    const messages = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Environment validation failed: ${messages}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
