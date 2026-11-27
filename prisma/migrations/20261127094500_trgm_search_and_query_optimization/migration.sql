-- Enable pg_trgm extension for accelerated substring search (ILIKE '%term%')
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Trigram GIN indexes for fast multi-field case-insensitive search
CREATE INDEX IF NOT EXISTS "idx_return_requests_name_trgm"
ON "return_requests" USING gin ("customer_name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "idx_return_requests_email_trgm"
ON "return_requests" USING gin ("customer_email" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "idx_return_requests_order_trgm"
ON "return_requests" USING gin ("order_id" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "idx_return_requests_ref_trgm"
ON "return_requests" USING gin ("reference" gin_trgm_ops);

-- Partial composite index for combined status + reason filtering with sorting
CREATE INDEX IF NOT EXISTS "idx_return_requests_active_status_reason_created"
ON "return_requests" ("status", "reason", "created_at" DESC)
WHERE "removed_at" IS NULL;
