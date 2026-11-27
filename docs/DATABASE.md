# ReturnDesk — Database Design

## 1. Overview

ReturnDesk uses **PostgreSQL** managed through **Prisma ORM** and SQL migrations. While Prisma models define structure and types, critical data invariants—including cross-column checks, positive quantities, and the partial unique index for live order-item requests—are explicitly enforced in PostgreSQL via custom SQL in the Prisma migration.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    RETURN_REQUESTS ||--o{ NOTES : "has many (append-only)"

    RETURN_REQUESTS {
        uuid id PK
        varchar_32 reference UK "Unique e.g. RD-00001"
        varchar_150 customer_name
        varchar_255 customer_email
        varchar_40 customer_phone
        varchar_100 order_id
        varchar_100 item_id
        varchar_200 item_name
        integer quantity "CHECK (quantity > 0)"
        return_reason reason "ENUM"
        request_status status "ENUM, default OPEN"
        resolution_type resolution "ENUM, nullable"
        numeric_12_2 refund_amount "nullable, > 0 when REFUND"
        timestamptz created_at
        timestamptz updated_at
        timestamptz removed_at "nullable soft-delete marker"
    }

    NOTES {
        uuid id PK
        uuid request_id FK "REFERENCES return_requests(id)"
        text content "CHECK (length(trim(content)) > 0)"
        timestamptz created_at
    }
```

---

## 3. Enums

| PostgreSQL Type | Values | Purpose |
| --- | --- | --- |
| `ReturnReason` | `DAMAGED`, `WRONG_ITEM`, `SIZE_ISSUE`, `NOT_AS_DESCRIBED`, `CHANGED_MIND` | Controlled classification for why the item is being returned. |
| `RequestStatus` | `OPEN`, `IN_REVIEW`, `APPROVED`, `REJECTED`, `COMPLETED` | Lifecycle state of the return request. |
| `ResolutionType` | `REFUND`, `REPLACEMENT`, `STORE_CREDIT` | Approved outcome for the customer. |

---

## 4. Tables & Columns

### Table: `return_requests`

| Column | PostgreSQL Type | Nullable | Default | Constraints & Notes |
| --- | --- | --- | --- | --- |
| `id` | `UUID` | No | `gen_random_uuid()` | Primary key |
| `reference` | `VARCHAR(32)` | No | Server-generated via `return_request_ref_seq` (`RD-00001`) | `UNIQUE` |
| `customer_name` | `VARCHAR(150)` | No | — | Non-empty trimmed string |
| `customer_email` | `VARCHAR(255)` | No | — | Non-empty trimmed email string |
| `customer_phone` | `VARCHAR(40)` | No | — | Non-empty trimmed phone string |
| `order_id` | `VARCHAR(100)` | No | — | Non-empty trimmed order identifier |
| `item_id` | `VARCHAR(100)` | No | — | Non-empty trimmed SKU/item identifier |
| `item_name` | `VARCHAR(200)` | No | — | Non-empty trimmed product name |
| `quantity` | `INTEGER` | No | — | `CHECK (quantity > 0)` |
| `reason` | `ReturnReason` | No | — | Enum constraint |
| `status` | `RequestStatus` | No | `'OPEN'` | Enum constraint |
| `resolution` | `ResolutionType` | Yes | `NULL` | Required when `APPROVED`/`COMPLETED`; `NULL` otherwise |
| `refund_amount` | `NUMERIC(12, 2)` | Yes | `NULL` | Exact decimal currency; `> 0` iff `resolution = 'REFUND'`, else `NULL` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | Automatically updated on modification |
| `removed_at` | `TIMESTAMPTZ` | Yes | `NULL` | Soft-deletion timestamp; non-null only for `OPEN` or `REJECTED` |

### Table: `notes`

| Column | PostgreSQL Type | Nullable | Default | Constraints & Notes |
| --- | --- | --- | --- | --- |
| `id` | `UUID` | No | `gen_random_uuid()` | Primary key |
| `request_id` | `UUID` | No | — | Foreign key → `return_requests(id)` `ON DELETE RESTRICT` |
| `content` | `TEXT` | No | — | `CHECK (length(trim(content)) > 0)` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Creation timestamp (used for chronological ordering) |

### Sequence: `return_request_ref_seq`
A dedicated PostgreSQL sequence (`START WITH 1 INCREMENT BY 1`) generates monotonically increasing numeric IDs formatted by the backend as `RD-00001`, `RD-00002`, etc. Using a database sequence eliminates race conditions and reference collisions under concurrent requests.

---

## 5. Constraints & Invariants

### Primary & Foreign Keys
- `return_requests_pkey` on `return_requests(id)`
- `notes_pkey` on `notes(id)`
- `notes_request_id_fkey` on `notes(request_id)` referencing `return_requests(id)` with `ON DELETE RESTRICT` and `ON UPDATE CASCADE`.

### Unique Constraints
- `return_requests_reference_key` (`UNIQUE` on `reference`).

### Partial Unique Index (BR-03)
```sql
CREATE UNIQUE INDEX idx_unique_live_order_item
ON return_requests (order_id, item_id)
WHERE status NOT IN ('REJECTED', 'COMPLETED') AND removed_at IS NULL;
```
**Why a partial unique index?**
Application-level `SELECT` + `INSERT` checks alone are vulnerable to TOCTOU (time-of-check to time-of-use) race conditions when two requests arrive concurrently. The partial unique index guarantees at the storage engine level that at most one active live (`OPEN`, `IN_REVIEW`, `APPROVED`) request exists for any `(order_id, item_id)` pair, while permitting subsequent requests once prior ones are `REJECTED`, `COMPLETED`, or soft-removed.

### Check Constraints
1. **Positive quantity**:
   ```sql
   ALTER TABLE return_requests
   ADD CONSTRAINT chk_return_requests_quantity_positive
   CHECK (quantity > 0);
   ```
2. **Non-empty required text fields**:
   ```sql
   ALTER TABLE return_requests
   ADD CONSTRAINT chk_return_requests_non_empty_fields
   CHECK (
     length(trim(reference)) > 0 AND
     length(trim(customer_name)) > 0 AND
     length(trim(customer_email)) > 0 AND
     length(trim(customer_phone)) > 0 AND
     length(trim(order_id)) > 0 AND
     length(trim(item_id)) > 0 AND
     length(trim(item_name)) > 0
   );
   ```
3. **Resolution and refund consistency (BR-02)**:
   ```sql
   ALTER TABLE return_requests
   ADD CONSTRAINT chk_return_requests_resolution_consistency
   CHECK (
     (
       status IN ('OPEN', 'IN_REVIEW', 'REJECTED')
       AND resolution IS NULL
       AND refund_amount IS NULL
     )
     OR
     (
       status IN ('APPROVED', 'COMPLETED')
       AND resolution IS NOT NULL
       AND (
         (resolution = 'REFUND' AND refund_amount IS NOT NULL AND refund_amount > 0)
         OR
         (resolution IN ('REPLACEMENT', 'STORE_CREDIT') AND refund_amount IS NULL)
       )
     )
   );
   ```
4. **Soft deletion eligibility (BR-05)**:
   ```sql
   ALTER TABLE return_requests
   ADD CONSTRAINT chk_return_requests_soft_delete_status
   CHECK (removed_at IS NULL OR status IN ('OPEN', 'REJECTED'));
   ```
5. **Non-empty note content**:
   ```sql
   ALTER TABLE notes
   ADD CONSTRAINT chk_notes_content_non_empty
   CHECK (length(trim(content)) > 0);
   ```

---

## 6. Indexing Strategy

| Index Name | Definition | Purpose |
| --- | --- | --- |
| `idx_unique_live_order_item` | `UNIQUE (order_id, item_id) WHERE status NOT IN ('REJECTED', 'COMPLETED') AND removed_at IS NULL` | Enforces BR-03 atomically across concurrent requests. |
| `idx_return_requests_active_created` | `(created_at DESC) WHERE removed_at IS NULL` | Speeds up default active desk listing and pagination. |
| `idx_return_requests_active_status_created` | `(status, created_at DESC) WHERE removed_at IS NULL` | Speeds up status filtering + dashboard count aggregation. |
| `idx_return_requests_active_reason_created` | `(reason, created_at DESC) WHERE removed_at IS NULL` | Speeds up reason filtering. |
| `idx_return_requests_active_updated` | `(updated_at DESC) WHERE removed_at IS NULL` | Speeds up sorting by `updatedAt`. |
| `idx_notes_request_created` | `(request_id, created_at ASC)` | Speeds up fetching chronological notes for a request. |

---

## 7. Soft Deletion & Referential Integrity

- `return_requests` rows are never deleted via SQL `DELETE` in application code.
- Setting `removed_at = NOW()` hides the record from all standard queries (`WHERE removed_at IS NULL`).
- Because `notes.request_id` uses `ON DELETE RESTRICT`, accidental hard deletion of a `return_requests` row that has notes is blocked by PostgreSQL.
