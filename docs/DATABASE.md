# ReturnDesk — Production-Quality PostgreSQL Database Design

## 1. Overview & Architectural Philosophy

ReturnDesk uses **PostgreSQL 16** managed via **Prisma ORM** and reproducible SQL migrations.

The database is treated as the **authoritative boundary of system truth and data integrity**. Rather than relying solely on application-level TypeScript/Zod checks—which cannot prevent concurrency races or direct database mutation errors—critical domain invariants are enforced natively inside PostgreSQL via:
1. **Primary & Foreign Key Constraints** with explicit cascade/restrict rules.
2. **Column-Level and Cross-Column CHECK Constraints** for status, resolutions, and non-empty inputs.
3. **Storage-Level Partial Unique Index** for live request uniqueness (BR-03).
4. **PostgreSQL Sequence** for race-free, collision-free human-readable reference generation.
5. **PostgreSQL Trigger** guaranteeing append-only immutability for internal notes (BR-06).

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    RETURN_REQUESTS ||--o{ NOTES : "has many (append-only, ON DELETE RESTRICT)"

    RETURN_REQUESTS {
        uuid id PK
        varchar_32 reference UK "e.g. RD-00001 (Monotonic via sequence)"
        varchar_150 customer_name "NOT NULL, non-empty"
        varchar_255 customer_email "NOT NULL, indexed"
        varchar_40 customer_phone "NOT NULL, non-empty"
        varchar_100 order_id "NOT NULL, indexed"
        varchar_100 item_id "NOT NULL, non-empty"
        varchar_200 item_name "NOT NULL, non-empty"
        integer quantity "NOT NULL, CHECK (quantity > 0)"
        ReturnReason reason "ENUM NOT NULL"
        RequestStatus status "ENUM NOT NULL DEFAULT 'OPEN'"
        ResolutionType resolution "ENUM nullable (mandatory when APPROVED)"
        numeric_12_2 refund_amount "nullable (> 0 when REFUND, NULL otherwise)"
        timestamptz created_at "NOT NULL DEFAULT NOW()"
        timestamptz updated_at "NOT NULL DEFAULT NOW()"
        timestamptz removed_at "nullable (soft-delete desk removal)"
    }

    NOTES {
        uuid id PK
        uuid request_id FK "REFERENCES return_requests(id) ON DELETE RESTRICT"
        text content "NOT NULL, CHECK (length(trim(content)) > 0)"
        timestamptz created_at "NOT NULL DEFAULT NOW() (Chronological index)"
    }
```

---

## 3. PostgreSQL Enums

| PostgreSQL Enum | Allowed Values | Description |
| --- | --- | --- |
| `ReturnReason` | `'DAMAGED'`, `'WRONG_ITEM'`, `'SIZE_ISSUE'`, `'NOT_AS_DESCRIBED'`, `'CHANGED_MIND'` | Controlled classification for why an item was returned. |
| `RequestStatus` | `'OPEN'`, `'IN_REVIEW'`, `'APPROVED'`, `'REJECTED'`, `'COMPLETED'` | Discrete lifecycle states. `REJECTED` and `COMPLETED` are terminal. |
| `ResolutionType` | `'REFUND'`, `'REPLACEMENT'`, `'STORE_CREDIT'` | Decided outcome for the customer upon approval. |

---

## 4. Tables & Schema Specification

### 4.1 Table: `return_requests`

```sql
CREATE TABLE "return_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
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
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_at" TIMESTAMPTZ(6),

    CONSTRAINT "return_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "return_requests_reference_key" UNIQUE ("reference")
);
```

### 4.2 Table: `notes`

```sql
CREATE TABLE "notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "request_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notes_request_id_fkey" FOREIGN KEY ("request_id")
        REFERENCES "return_requests"("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);
```

---

## 5. Database Constraints & Data Invariants

### 5.1 Positive Quantity Constraint
Ensures quantities are strictly positive whole units:
```sql
ALTER TABLE "return_requests"
ADD CONSTRAINT "chk_return_requests_quantity_positive"
CHECK ("quantity" > 0);
```

### 5.2 Non-Empty Text Constraint
Prevents whitespace-only inputs from bypassing required fields:
```sql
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
```

### 5.3 Resolution & Refund Amount Consistency (BR-02)
Enforces that:
1. `OPEN`, `IN_REVIEW`, and `REJECTED` requests have neither a resolution nor a refund amount.
2. `APPROVED` and `COMPLETED` requests must record a valid resolution.
3. If resolution is `REFUND`, `refund_amount` is required and must be strictly positive (`> 0`).
4. If resolution is `REPLACEMENT` or `STORE_CREDIT`, `refund_amount` must be `NULL`.

```sql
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
```

### 5.4 Soft-Deletion Eligibility Constraint (BR-05)
Ensures at the database level that requests in active processing or approved states (`IN_REVIEW`, `APPROVED`, `COMPLETED`) can never have `removed_at` populated:
```sql
ALTER TABLE "return_requests"
ADD CONSTRAINT "chk_return_requests_soft_delete_status"
CHECK ("removed_at" IS NULL OR "status" IN ('OPEN', 'REJECTED'));
```

### 5.5 Partial Unique Index for Live Requests (BR-03)
Enforces that at most one active request exists for any given `(order_id, item_id)` pair, atomically resolving race conditions:
```sql
CREATE UNIQUE INDEX "idx_unique_live_order_item"
ON "return_requests" ("order_id", "item_id")
WHERE "status" NOT IN ('REJECTED', 'COMPLETED') AND "removed_at" IS NULL;
```

---

## 6. Concurrency & Transaction Strategy

1. **Race-Condition Safety on Request Creation**:
   - Two concurrent `POST /api/requests` with identical `orderId` and `itemId` are serialized by PostgreSQL's unique index. One transaction commits successfully; the conflicting transaction fails with error code `23505` (`P2002` in Prisma), translated cleanly to `409 DUPLICATE_LIVE_REQUEST`.
2. **Reference Number Generation**:
   - Uses PostgreSQL sequence `return_request_ref_seq`.
   - `SELECT nextval('return_request_ref_seq')` guarantees non-blocking, unique, monotonic sequence values across all concurrent server workers without lock contention.
3. **Atomic Multi-Write Operations**:
   - Creation (fetching sequence + inserting request row) and status transitions with note creation execute within `prisma.$transaction`.
   - Simple reads (`GET /api/requests/[id]`, list queries) bypass transactions for optimal query throughput.

---

## 7. Append-Only Notes Integrity Trigger (BR-06)

In addition to omitting `PATCH` and `DELETE` API endpoints, PostgreSQL enforces immutability directly via a trigger function:
```sql
CREATE OR REPLACE FUNCTION trg_prevent_notes_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Notes are append-only: UPDATE and DELETE operations are forbidden.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_notes_immutable"
BEFORE UPDATE OR DELETE ON "notes"
FOR EACH ROW
EXECUTE FUNCTION trg_prevent_notes_mutation();
```

Any direct SQL `UPDATE` or `DELETE` attempt against `notes` is rejected immediately by the PostgreSQL database engine.

---

## 8. Indexing Strategy

| Index Name | Target Columns / Filter | Access Pattern Optimized |
| --- | --- | --- |
| `return_requests_reference_key` | `reference` (UNIQUE) | Single-record lookup by human-readable reference. |
| `idx_unique_live_order_item` | `(order_id, item_id)` WHERE active live | BR-03 atomicity & live uniqueness validation. |
| `idx_return_requests_order_id` | `order_id` | Filter and search by order reference. |
| `idx_return_requests_customer_email` | `customer_email` | Customer contact lookup. |
| `idx_return_requests_active_created` | `created_at DESC` WHERE `removed_at IS NULL` | Default active desk listing and pagination. |
| `idx_return_requests_active_status_created` | `status, created_at DESC` WHERE active | Status filtering and dashboard status aggregation. |
| `idx_return_requests_active_reason_created` | `reason, created_at DESC` WHERE active | Reason filtering dropdown. |
| `idx_return_requests_active_updated` | `updated_at DESC` WHERE active | Sorting desk by recently updated timestamp. |
| `idx_notes_request_created` | `request_id, created_at ASC` | Chronological note stream rendering on request detail. |

---

## 9. Migration History

1. **`20261127075205_init`**:
   - Initial table creation (`return_requests`, `notes`).
   - Sequence creation `return_request_ref_seq`.
   - Check constraints: `chk_return_requests_quantity_positive`, `chk_return_requests_non_empty_fields`, `chk_return_requests_resolution_consistency`, `chk_return_requests_soft_delete_status`, `chk_notes_content_non_empty`.
   - Partial unique index: `idx_unique_live_order_item`.
   - Active desk listing partial indexes.
2. **`20261127084714_notes_immutability_and_lookup_indexes`**:
   - Secondary lookup indexes: `idx_return_requests_order_id`, `idx_return_requests_customer_email`.
   - Trigger `trg_notes_immutable` and trigger function `trg_prevent_notes_mutation` enforcing notes immutability.

---

## 10. Database Verification

All database constraints and triggers are verified through automated Vitest tests against a live PostgreSQL instance:
- `chk_return_requests_quantity_positive`: verified (`quantity: 0` rejected).
- `chk_return_requests_resolution_consistency`: verified (invalid resolutions/refund amounts rejected).
- `idx_unique_live_order_item`: verified under concurrent requests.
- `trg_notes_immutable`: verified (`UPDATE` and `DELETE` on `notes` throw PostgreSQL exceptions).
- `chk_return_requests_soft_delete_status`: verified (removing `IN_REVIEW`/`APPROVED`/`COMPLETED` rejected).
