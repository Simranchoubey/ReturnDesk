-- CreateEnum
CREATE TYPE "ReturnReason" AS ENUM ('DAMAGED', 'WRONG_ITEM', 'SIZE_ISSUE', 'NOT_AS_DESCRIBED', 'CHANGED_MIND');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ResolutionType" AS ENUM ('REFUND', 'REPLACEMENT', 'STORE_CREDIT');

-- CreateTable
CREATE TABLE "return_requests" (
    "id" UUID NOT NULL,
    "reference" VARCHAR(32) NOT NULL,
    "customer_name" VARCHAR(150) NOT NULL,
    "customer_email" VARCHAR(255) NOT NULL,
    "customer_phone" VARCHAR(40) NOT NULL,
    "order_id" VARCHAR(100) NOT NULL,
    "item_id" VARCHAR(100) NOT NULL,
    "item_name" VARCHAR(200) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" "ReturnReason" NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'OPEN',
    "resolution" "ResolutionType",
    "refund_amount" DECIMAL(12,2),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "removed_at" TIMESTAMPTZ(6),

    CONSTRAINT "return_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notes" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "return_requests_reference_key" ON "return_requests"("reference");

-- CreateIndex
CREATE INDEX "idx_notes_request_created" ON "notes"("request_id", "created_at");

-- AddForeignKey
ALTER TABLE "notes" ADD CONSTRAINT "notes_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "return_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Sequence for human-readable request references (RD-00001, RD-00002, ...)
CREATE SEQUENCE "return_request_ref_seq" START WITH 1 INCREMENT BY 1;

-- Data integrity check constraints
ALTER TABLE "return_requests"
ADD CONSTRAINT "chk_return_requests_quantity_positive"
CHECK ("quantity" > 0);

ALTER TABLE "return_requests"
ADD CONSTRAINT "chk_return_requests_non_empty_fields"
CHECK (
  length(trim("reference")) > 0 AND
  length(trim("customer_name")) > 0 AND
  length(trim("customer_email")) > 0 AND
  length(trim("customer_phone")) > 0 AND
  length(trim("order_id")) > 0 AND
  length(trim("item_id")) > 0 AND
  length(trim("item_name")) > 0
);

-- BR-02: Resolution and refund amount consistency
ALTER TABLE "return_requests"
ADD CONSTRAINT "chk_return_requests_resolution_consistency"
CHECK (
  (
    "status" IN ('OPEN', 'IN_REVIEW', 'REJECTED')
    AND "resolution" IS NULL
    AND "refund_amount" IS NULL
  )
  OR
  (
    "status" IN ('APPROVED', 'COMPLETED')
    AND "resolution" IS NOT NULL
    AND (
      ("resolution" = 'REFUND' AND "refund_amount" IS NOT NULL AND "refund_amount" > 0)
      OR
      ("resolution" IN ('REPLACEMENT', 'STORE_CREDIT') AND "refund_amount" IS NULL)
    )
  )
);

-- BR-05: Only OPEN or REJECTED requests may be soft-removed
ALTER TABLE "return_requests"
ADD CONSTRAINT "chk_return_requests_soft_delete_status"
CHECK ("removed_at" IS NULL OR "status" IN ('OPEN', 'REJECTED'));

-- Non-empty internal notes
ALTER TABLE "notes"
ADD CONSTRAINT "chk_notes_content_non_empty"
CHECK (length(trim("content")) > 0);

-- BR-03: Enforce at most one active live request per (order_id, item_id)
CREATE UNIQUE INDEX "idx_unique_live_order_item"
ON "return_requests" ("order_id", "item_id")
WHERE "status" NOT IN ('REJECTED', 'COMPLETED') AND "removed_at" IS NULL;

-- Partial indexes for fast active-desk search, filtering, and sorting
CREATE INDEX "idx_return_requests_active_created"
ON "return_requests" ("created_at" DESC)
WHERE "removed_at" IS NULL;

CREATE INDEX "idx_return_requests_active_status_created"
ON "return_requests" ("status", "created_at" DESC)
WHERE "removed_at" IS NULL;

CREATE INDEX "idx_return_requests_active_reason_created"
ON "return_requests" ("reason", "created_at" DESC)
WHERE "removed_at" IS NULL;

CREATE INDEX "idx_return_requests_active_updated"
ON "return_requests" ("updated_at" DESC)
WHERE "removed_at" IS NULL;
