# ReturnDesk — Business Rules Specification

All business rules are enforced in the backend domain/service layer and reinforced by PostgreSQL database constraints. The frontend UI mirrors these rules for usability (only offering legal actions), but never serves as the enforcement boundary.

---

## BR-01: Status Lifecycle

### Explanation
Every return request starts in `OPEN` and follows a strict directed acyclic lifecycle. Once a request reaches `REJECTED` or `COMPLETED`, it is in a terminal state and cannot transition further.

Allowed transitions:
- `OPEN` → `IN_REVIEW`
- `IN_REVIEW` → `APPROVED`
- `IN_REVIEW` → `REJECTED`
- `APPROVED` → `COMPLETED`

### Valid Scenarios
- Moving a newly created `OPEN` request to `IN_REVIEW`.
- Moving an `IN_REVIEW` request to `APPROVED` (with valid resolution) or `REJECTED`.
- Moving an `APPROVED` request to `COMPLETED`.

### Invalid Scenarios
- `OPEN` → `APPROVED`, `OPEN` → `REJECTED`, or `OPEN` → `COMPLETED` (skipping review).
- `IN_REVIEW` → `OPEN` or `IN_REVIEW` → `COMPLETED`.
- `APPROVED` → `IN_REVIEW`, `APPROVED` → `REJECTED`, or `APPROVED` → `OPEN`.
- Any transition out of `REJECTED` or `COMPLETED`.
- Self-transition (e.g., `OPEN` → `OPEN`).

### Enforcement
- **Backend**: Centralized `ALLOWED_TRANSITIONS` map and `assertValidTransition(currentStatus, targetStatus)` helper in `src/lib/domain/return-rules.ts`.
- **Database**: `RequestStatus` PostgreSQL enum ensures only the 5 valid status values can exist in `return_requests.status`.

### HTTP Response on Violation
- **HTTP Status**: `409 Conflict`
- **Error Code**: `INVALID_STATUS_TRANSITION`

---

## BR-02: Approval Requires a Resolution

### Explanation
A request cannot enter `APPROVED` without an explicit resolution (`REFUND`, `REPLACEMENT`, or `STORE_CREDIT`). Furthermore, monetary amounts are only permitted when the resolution is `REFUND`.

Rules when `targetStatus === 'APPROVED'`:
- `resolution` must be one of `REFUND`, `REPLACEMENT`, `STORE_CREDIT`.
- If `resolution === 'REFUND'`: `refundAmount` is mandatory and must be strictly greater than `0` (`> 0`).
- If `resolution === 'REPLACEMENT'` or `resolution === 'STORE_CREDIT'`: `refundAmount` must be `null` (or omitted).
- Non-approval transitions (`IN_REVIEW`, `REJECTED`, `COMPLETED`) must not supply conflicting resolution changes (`COMPLETED` preserves the existing resolution recorded at `APPROVED`).

### Valid Scenarios
- Approving with `{ status: "APPROVED", resolution: "REFUND", refundAmount: 49.99 }`.
- Approving with `{ status: "APPROVED", resolution: "REPLACEMENT" }` (or `refundAmount: null`).
- Approving with `{ status: "APPROVED", resolution: "STORE_CREDIT" }` (or `refundAmount: null`).

### Invalid Scenarios
- Approving without a `resolution`.
- Approving with `resolution: "REFUND"` and missing `refundAmount`, `refundAmount: 0`, or `refundAmount: -10`.
- Approving with `resolution: "REPLACEMENT"` and `refundAmount: 25`.
- Approving with `resolution: "STORE_CREDIT"` and `refundAmount: 10`.

### Enforcement
- **Backend**: Zod schema refinement + centralized `validateApprovalPayload` domain validator.
- **Database**: PostgreSQL `CHECK` constraint `chk_return_requests_resolution_consistency` verifying that:
  - `OPEN`, `IN_REVIEW`, `REJECTED` rows have `resolution IS NULL AND refund_amount IS NULL`.
  - `APPROVED`, `COMPLETED` rows have `resolution IS NOT NULL`.
  - `resolution = 'REFUND'` requires `refund_amount IS NOT NULL AND refund_amount > 0`.
  - `resolution IN ('REPLACEMENT', 'STORE_CREDIT')` requires `refund_amount IS NULL`.

### HTTP Response on Violation
- **HTTP Status**: `400 Bad Request`
- **Error Codes**:
  - `RESOLUTION_REQUIRED`: Target status is `APPROVED` but `resolution` was omitted or null.
  - `REFUND_AMOUNT_REQUIRED`: Resolution is `REFUND` but `refundAmount` was omitted or null.
  - `INVALID_REFUND_AMOUNT`: `refundAmount` is not a positive number greater than zero.
  - `REFUND_AMOUNT_NOT_ALLOWED`: Resolution is `REPLACEMENT` or `STORE_CREDIT` but `refundAmount` was provided.
  - `INVALID_RESOLUTION`: Provided resolution is not permitted for the transition.

---

## BR-03: One Live Request Per Order-Item Combination

### Explanation
A customer cannot have two simultaneous live return requests for the same `(order_id, item_id)` pair.
- **Live statuses**: `OPEN`, `IN_REVIEW`, `APPROVED` (while `removed_at IS NULL`).
- **Closed statuses**: `REJECTED`, `COMPLETED` (or soft-removed `OPEN` requests).

Once an earlier request reaches `REJECTED` or `COMPLETED` (or is soft-removed while `OPEN`), a new request for that same `(order_id, item_id)` is permitted.

### Valid Scenarios
- Creating a request for `(ORD-1001, SKU-A)` when no live request exists for that pair.
- Creating a request for `(ORD-1001, SKU-B)` while `(ORD-1001, SKU-A)` is `OPEN`.
- Creating a new request for `(ORD-1001, SKU-A)` after the previous one became `REJECTED` or `COMPLETED`.

### Invalid Scenarios
- Creating a request for `(ORD-1001, SKU-A)` when an active request for `(ORD-1001, SKU-A)` is `OPEN`, `IN_REVIEW`, or `APPROVED`.
- Updating an `OPEN` or `IN_REVIEW` request's `orderId`/`itemId` to match another active live request's `(orderId, itemId)`.
- Sending two concurrent `POST /api/requests` requests for the same `(ORD-1001, SKU-A)`.

### Enforcement
- **Backend**: Application pre-check for clear messaging plus catch of PostgreSQL unique constraint violation (`P2002` / SQLSTATE `23505`) for concurrency safety.
- **Database**: Partial unique index:
  ```sql
  CREATE UNIQUE INDEX idx_unique_live_order_item
  ON return_requests (order_id, item_id)
  WHERE status NOT IN ('REJECTED', 'COMPLETED') AND removed_at IS NULL;
  ```

### HTTP Response on Violation
- **HTTP Status**: `409 Conflict`
- **Error Code**: `DUPLICATE_LIVE_REQUEST`

---

## BR-04: Locked Once Decided

### Explanation
Once a return request has been decided—meaning its status is `APPROVED`, `REJECTED`, or `COMPLETED`—its customer details, order/item details, quantity, and return reason are immutable. Only `OPEN` and `IN_REVIEW` requests may be edited via `PATCH /api/requests/[id]`. Internal notes may still be added at any lifecycle stage via `POST /api/requests/[id]/notes`.

### Valid Scenarios
- Editing `customerEmail` or `quantity` on an `OPEN` or `IN_REVIEW` request.
- Adding a note to an `APPROVED`, `REJECTED`, or `COMPLETED` request.

### Invalid Scenarios
- Sending `PATCH /api/requests/[id]` with customer, order, item, quantity, or reason updates when status is `APPROVED`, `REJECTED`, or `COMPLETED`.

### Enforcement
- **Backend**: `assertEditable(status)` guard in the update service checks `EDITABLE_STATUSES` (`OPEN`, `IN_REVIEW`) before applying updates.

### HTTP Response on Violation
- **HTTP Status**: `409 Conflict`
- **Error Code**: `REQUEST_ALREADY_DECIDED` (legacy alias `REQUEST_LOCKED` supported)

---

## BR-05: Soft Deletion

### Explanation
Return requests must never be permanently deleted from PostgreSQL. Removing a request sets `removed_at` to the current timestamp, hiding it from standard listing (`GET /api/requests`), dashboard stats, and single-record retrieval (`GET /api/requests/[id]`, `PATCH`, `POST .../notes`).

Only requests in `OPEN` or `REJECTED` status may be removed. Requests in `IN_REVIEW`, `APPROVED`, or `COMPLETED` cannot be removed.

### Valid Scenarios
- `DELETE /api/requests/[id]` on an active `OPEN` request → sets `removedAt`, returns `200`.
- `DELETE /api/requests/[id]` on an active `REJECTED` request → sets `removedAt`, returns `200`.
- Subsequent `GET /api/requests/[id]` on the removed request → returns `404 REQUEST_NOT_FOUND`.

### Invalid Scenarios
- `DELETE /api/requests/[id]` on an `IN_REVIEW`, `APPROVED`, or `COMPLETED` request.
- `DELETE /api/requests/[id]` on an already removed request (`404 REQUEST_NOT_FOUND`).

### Enforcement
- **Backend**: `assertRemovable(status)` guard in the removal service permits only `OPEN` and `REJECTED`; updates `removedAt` instead of issuing SQL `DELETE`.
- **Database**: `CHECK` constraint `chk_return_requests_soft_delete_status` (`removed_at IS NULL OR status IN ('OPEN', 'REJECTED')`) guarantees database-level protection even against direct SQL mutations.

### HTTP Response on Violation
- **HTTP Status**: `409 Conflict` (for disallowed status) or `404 Not Found` (if missing or already removed)
- **Error Code**: `REMOVAL_NOT_ALLOWED` (`409`, legacy alias `CANNOT_REMOVE_REQUEST` supported) / `REQUEST_NOT_FOUND` (`404`)

---

## BR-06: Append-Only Internal Notes

### Explanation
Internal notes provide an immutable audit trail on a return request. Notes can be created on any active (non-removed) request regardless of status, are returned in ascending chronological order (`created_at ASC`), and cannot be modified or deleted.

### Enforcement
- **Backend**: Only `POST /api/requests/[id]/notes` exists; no `PATCH` or `DELETE` note endpoints are implemented.
- **Database**: `notes.content` requires non-empty trimmed text (`CHECK (length(trim(content)) > 0)`), linked via `FOREIGN KEY (request_id) REFERENCES return_requests(id) ON DELETE RESTRICT`. In addition, PostgreSQL trigger `trg_notes_immutable` intercepts and aborts any direct `UPDATE` or `DELETE` statements on the `notes` table.

---

## Concurrency & Race Condition Protections

1. **Parallel Request Creation**: Handled via PostgreSQL database sequence `return_request_ref_seq` for monotonic reference generation (`RD-XXXXX`) without table-locking overhead, and partial unique index `idx_unique_live_order_item` enforcing single active request per order-item at PostgreSQL serialization level (returning `409 DUPLICATE_LIVE_REQUEST`).
2. **Concurrent Edits vs Status Deciding**: Handled via atomic conditional updates (`updateMany` with `where: { id, status: { in: ['OPEN', 'IN_REVIEW'] }, removedAt: null }`). If an agent attempts to edit while another decides (approves/rejects) the request, the conditional update count is 0, triggering an instant verification re-read that throws `409 REQUEST_ALREADY_DECIDED`.
3. **Concurrent Transition & Removal**: Handled via atomic conditional updates (`where: { id, status: expectedStatus, removedAt: null }`). If state changed in another concurrent transaction, the condition fails and returns `409 INVALID_STATUS_TRANSITION` or `409 REMOVAL_NOT_ALLOWED`.
4. **Append-Only Immutability**: Protected at runtime by omitting update/delete note handlers and at database engine level via `trg_prevent_notes_mutation` PL/pgSQL trigger.
