# ReturnDesk — Test Plan

## 1. Testing Strategy

ReturnDesk uses a three-tier automated testing strategy:
1. **Unit Tests (Vitest)**: Test pure domain rules (`return-rules.ts`), transition matrix, approval resolution checks, and Zod validators.
2. **API & Database Integration Tests (Vitest)**: Execute directly against a real PostgreSQL database (no mocked ORM) via service/handler calls to verify HTTP status codes, JSON error shapes, PostgreSQL constraints, and concurrent request behavior.
3. **End-to-End Browser Tests (Playwright)**: Exercise core agent flows in a real browser across desktop and `375px` mobile viewports.

---

## 2. Test Matrix

| Area | Scenario | Expected Outcome | Test Layer |
| --- | --- | --- | --- |
| **Lifecycle (BR-01)** | `OPEN → IN_REVIEW` | `200`, status becomes `IN_REVIEW` | Unit + Integration |
| **Lifecycle (BR-01)** | `OPEN → COMPLETED` | `409 INVALID_STATUS_TRANSITION` | Unit + Integration |
| **Lifecycle (BR-01)** | `OPEN → APPROVED` / `OPEN → REJECTED` | `409 INVALID_STATUS_TRANSITION` | Unit + Integration |
| **Lifecycle (BR-01)** | `IN_REVIEW → APPROVED` (valid resolution) | `200`, status `APPROVED`, resolution & refund persisted | Unit + Integration |
| **Lifecycle (BR-01)** | `IN_REVIEW → REJECTED` | `200`, status `REJECTED` | Unit + Integration |
| **Lifecycle (BR-01)** | `APPROVED → COMPLETED` | `200`, status `COMPLETED` | Unit + Integration |
| **Lifecycle (BR-01)** | `REJECTED → any` | `409 INVALID_STATUS_TRANSITION` | Unit + Integration |
| **Lifecycle (BR-01)** | `COMPLETED → any` | `409 INVALID_STATUS_TRANSITION` | Unit + Integration |
| **Approval (BR-02)** | `APPROVED` without `resolution` | `400 INVALID_RESOLUTION` | Unit + Integration |
| **Approval (BR-02)** | `REFUND` without `refundAmount` | `400 INVALID_RESOLUTION` | Unit + Integration |
| **Approval (BR-02)** | `REFUND` with `refundAmount = 0` or `-5` | `400 INVALID_RESOLUTION` | Unit + Integration |
| **Approval (BR-02)** | `REFUND` with `refundAmount = 49.99` | `200`, `refundAmount` stored as `"49.99"` | Integration |
| **Approval (BR-02)** | `REPLACEMENT` with `refundAmount = 10` | `400 INVALID_RESOLUTION` | Unit + Integration |
| **Approval (BR-02)** | `STORE_CREDIT` with `refundAmount = 10` | `400 INVALID_RESOLUTION` | Unit + Integration |
| **Duplicates (BR-03)** | Create duplicate when existing is `OPEN`, `IN_REVIEW`, or `APPROVED` | `409 DUPLICATE_LIVE_REQUEST` | Integration |
| **Duplicates (BR-03)** | Create for same `(orderId, itemId)` after `REJECTED` | `201`, new reference generated | Integration |
| **Duplicates (BR-03)** | Create for same `(orderId, itemId)` after `COMPLETED` | `201`, new reference generated | Integration |
| **Duplicates (BR-03)** | Two concurrent `POST /api/requests` for same `(orderId, itemId)` | Exactly 1 returns `201`, 1 returns `409 DUPLICATE_LIVE_REQUEST` | Integration |
| **Locking (BR-04)** | `PATCH` details on `OPEN` or `IN_REVIEW` | `200`, fields updated | Integration |
| **Locking (BR-04)** | `PATCH` details on `APPROVED`, `REJECTED`, or `COMPLETED` | `409 REQUEST_LOCKED` | Integration |
| **Locking (BR-04)** | `POST /notes` on `APPROVED`, `REJECTED`, or `COMPLETED` | `201`, note appended | Integration |
| **Removal (BR-05)** | `DELETE` on `OPEN` request | `200`, `removedAt` set in DB, hidden from list/detail (`404`) | Integration |
| **Removal (BR-05)** | `DELETE` on `REJECTED` request | `200`, `removedAt` set in DB, hidden from list/detail (`404`) | Integration |
| **Removal (BR-05)** | `DELETE` on `IN_REVIEW`, `APPROVED`, `COMPLETED` | `409 CANNOT_REMOVE_REQUEST` | Integration |
| **Removal (BR-05)** | `DELETE` on already removed request | `404 REQUEST_NOT_FOUND` | Integration |
| **Notes (BR-06)** | Add multiple notes | `201`, returned in ascending `createdAt` order | Integration |
| **Notes (BR-06)** | Attempt `PATCH` or `DELETE` on notes route | Not supported (`404`/`405`) | Integration |
| **Listing & Search** | Search by `customerName`, `customerEmail`, `orderId`, `reference` | Returns matching active records only | Integration |
| **Listing & Search** | Filter by `status`, `reason`, and combined search + status + reason | Accurate intersection count and rows | Integration |
| **Listing & Search** | Sort by `createdAt`, `updatedAt`, `reference`, `status` (`asc`/`desc`) | Deterministic order; invalid sortBy returns `400` | Integration |
| **Listing & Search** | Pagination (`page`, `limit`) & empty result set | Accurate `total`, `totalPages`, empty `items: []` | Integration |
| **UI & Responsive** | Create, search (debounced), edit, approve, add note, remove, mobile 375px | Legal actions only, error surfacing, no horizontal overflow | Playwright E2E |
