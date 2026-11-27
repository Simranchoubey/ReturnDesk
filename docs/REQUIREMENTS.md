# ReturnDesk — Requirements Analysis

## 1. Product Overview

**ReturnDesk** is an internal returns-management web application built for a small e-commerce company's customer support team. When a customer contacts support to return or replace a purchased item, an internal support agent logs the return request, tracks it through a controlled review lifecycle, records the approved resolution (refund, replacement, or store credit), attaches immutable internal notes, completes the fulfillment, and removes eligible closed or unreviewed requests from the active desk without losing audit history.

ReturnDesk is strictly an internal operations tool for support agents—not a customer-facing self-service portal.

---

## 2. Problem Statement

Small e-commerce support teams often manage returns in ad-hoc spreadsheets or generic email threads, leading to:
- Duplicate return requests filed for the same order item.
- Invalid or skipped workflow steps (e.g., completing a return without a recorded resolution or refund amount).
- Accidental edits to approved or closed return terms.
- Hard deletion of records, destroying audit trails.
- Slow, client-side filtering that breaks down as request volume grows.

ReturnDesk solves these problems by enforcing all workflow, uniqueness, immutability, and soft-deletion invariants in a server-side REST API backed by PostgreSQL constraints.

---

## 3. Target Users

| Role | Description | Primary Needs |
| --- | --- | --- |
| **Customer Support Agent** | Internal team member handling customer return inquiries | Quickly log new requests, search/filter the active desk, review items, record internal notes, approve/reject with accurate resolutions, and complete or remove eligible requests. |
| **Support Lead / Auditor** | Team lead reviewing operations and edge cases | Confidence that business rules cannot be bypassed, full chronological note history per request, and preserved records in PostgreSQL even after desk removal. |

---

## 4. Functional Requirements

| ID | Requirement | Description |
| --- | --- | --- |
| **FR-01** | Create Return Request | Agents can create a return request with customer details (`customerName`, `customerEmail`, `customerPhone`), `orderId`, product details (`itemId`, `itemName`, `quantity`), and a `reason` from the controlled list (`DAMAGED`, `WRONG_ITEM`, `SIZE_ISSUE`, `NOT_AS_DESCRIBED`, `CHANGED_MIND`). |
| **FR-02** | Auto-Generated Reference | The backend automatically generates a unique, human-readable `reference` (e.g., `RD-00001`) for every created request. Agents never enter or edit the reference. |
| **FR-03** | Dashboard Overview | The home dashboard displays live counts derived directly from active PostgreSQL records: Total, Open, In Review, Approved, Rejected, and Completed requests, plus a list of recent active requests. |
| **FR-04** | Server-Side Listing, Search, Filtering, Sorting & Pagination | Agents can search active requests by customer name, customer email, order ID, or request reference; filter by `status` and `reason`; sort by approved fields (`createdAt`, `updatedAt`, `reference`, `status`) in `ASC` or `DESC` order; and paginate (`page`, `limit`). All operations execute together in PostgreSQL. |
| **FR-05** | Debounced Search UI | The requests listing search input debounces user typing so an API request is not fired on every keystroke. |
| **FR-06** | View Request Details | Agents can open a single active request to view all customer, order, item, status, resolution, refund amount, timestamps, and chronological notes. |
| **FR-07** | Edit Unreviewed / In-Review Requests | Agents can update customer and item details of a request while its status is `OPEN` or `IN_REVIEW`. |
| **FR-08** | Status Transitions | Agents can transition a request through valid lifecycle states (`OPEN → IN_REVIEW`, `IN_REVIEW → APPROVED`, `IN_REVIEW → REJECTED`, `APPROVED → COMPLETED`). |
| **FR-09** | Resolution & Refund Recording | Moving a request to `APPROVED` requires a `resolution` (`REFUND`, `REPLACEMENT`, `STORE_CREDIT`) and enforces `refundAmount > 0` for `REFUND` and `null` otherwise. |
| **FR-10** | Append-Only Internal Notes | Agents can add internal notes to any active request at any point in its lifecycle (including `APPROVED`, `REJECTED`, and `COMPLETED`). Notes are returned chronologically and cannot be edited or deleted. |
| **FR-11** | Soft Removal from Active Desk | Agents can remove `OPEN` or `REJECTED` requests from the active desk (`removedAt` timestamp). Removed requests disappear from listings and detail endpoints while remaining intact in PostgreSQL. |
| **FR-12** | State-Aware UI Actions | The frontend only offers legal actions for the request's current status, prompts confirmation for destructive or critical decisions, and surfaces all backend error messages clearly. |

---

## 5. Non-Functional Requirements

| ID | Requirement | Target / Specification |
| --- | --- | --- |
| **NFR-01** | Persistent Relational Storage | All data persists in PostgreSQL via Prisma ORM; no in-memory stores, JSON files, or browser storage for application data. |
| **NFR-02** | Server-Side Enforcement | Every validation and business rule is enforced in backend route handlers/services and protected by PostgreSQL constraints. |
| **NFR-03** | Honest HTTP Semantics | Responses use standardized JSON envelopes (`{ success: true, data }` / `{ success: false, error: { code, message } }`) and accurate status codes (`200`, `201`, `400`, `404`, `409`, `500`). |
| **NFR-04** | Responsive Design | The entire UI is usable from `375px` mobile viewports up to desktop widths without horizontal overflow or inaccessible controls. |
| **NFR-05** | Query Safety & Performance | Dynamic sort columns are validated against an explicit allowlist; Prisma parameterized queries prevent SQL injection; indexes cover active listings and uniqueness checks. |
| **NFR-06** | Maintainability & Type Safety | Written in strict TypeScript with Zod schemas, centralized error handling, no `any` escapes, and clear separation between HTTP handlers, domain services, and UI components. |
| **NFR-07** | Deployment Readiness | Compatible with Next.js deployment on Vercel and managed PostgreSQL (e.g., Neon), configured solely via environment variables. |

---

## 6. Business Requirements

| ID | Rule Summary |
| --- | --- |
| **BR-01** | **Status Lifecycle**: Only `OPEN → IN_REVIEW`, `IN_REVIEW → APPROVED`, `IN_REVIEW → REJECTED`, and `APPROVED → COMPLETED` are permitted. `REJECTED` and `COMPLETED` are terminal states. |
| **BR-02** | **Approval Requires Resolution**: `APPROVED` requests must specify `REFUND`, `REPLACEMENT`, or `STORE_CREDIT`. `REFUND` requires `refundAmount > 0`; `REPLACEMENT` and `STORE_CREDIT` require `refundAmount` to be `null`. |
| **BR-03** | **One Live Request Per Order-Item**: At most one active (non-removed) request with status `OPEN`, `IN_REVIEW`, or `APPROVED` may exist for a given `(orderId, itemId)` pair. New requests are allowed once prior requests are `REJECTED`, `COMPLETED`, or soft-removed. |
| **BR-04** | **Locked Once Decided**: Requests in `APPROVED`, `REJECTED`, or `COMPLETED` cannot have customer or item details edited. Notes may still be added. |
| **BR-05** | **Soft Deletion**: Requests are never hard-deleted. Only `OPEN` and `REJECTED` requests may be soft-removed (`removedAt`). `IN_REVIEW`, `APPROVED`, and `COMPLETED` requests cannot be removed. |

---

## 7. User Workflows

### Workflow 1: Intake & Review
1. Support agent clicks **New Request** and enters customer contact info, order ID, item ID/name, quantity, and return reason.
2. System validates input, checks live-request uniqueness, generates `RD-XXXXX`, and saves the request as `OPEN`.
3. Agent opens the request and clicks **Start Review**, transitioning it to `IN_REVIEW`.
4. Agent verifies details, corrects a typo via **Edit** if needed, and adds internal notes.

### Workflow 2: Decision & Completion
1. On an `IN_REVIEW` request, agent chooses **Approve** or **Reject**.
2. If approving, agent selects a resolution (`REFUND` with positive amount, `REPLACEMENT`, or `STORE_CREDIT`) and confirms.
3. Once `APPROVED`, request details are locked; agent adds fulfillment notes if needed and clicks **Complete** to move it to `COMPLETED`.

### Workflow 3: Removal from Desk
1. On an `OPEN` or `REJECTED` request, agent clicks **Remove** and confirms.
2. System sets `removedAt`, hides the request from active views and endpoints, and retains the row in PostgreSQL.

---

## 8. Acceptance Criteria

- Creating a request generates a unique reference and persists in PostgreSQL across server restarts.
- Searching, filtering by status/reason, sorting, and paging all operate together on the server and return accurate pagination metadata.
- Attempting any forbidden status transition, invalid approval resolution/refund amount, duplicate live `(orderId, itemId)` request (including concurrent requests), edit on a decided request, or removal of an `IN_REVIEW`/`APPROVED`/`COMPLETED` request returns `400` or `409` with a descriptive error code and message.
- Notes append chronologically and expose no update or delete capability.
- All UI screens handle loading, empty, and server-error states cleanly at `375px` and desktop viewports.

---

## 9. Scope & Out-of-Scope Features

### In Scope
- Internal return request intake, listing, detail inspection, editing, status lifecycle, resolution recording, immutable notes, soft removal, and live dashboard statistics.
- Seed script generating 30+ realistic requests across all statuses and reasons.
- Automated Vitest unit/integration tests and Playwright end-to-end tests.

### Out of Scope
- Customer-facing login or self-service portal.
- Multi-user authentication/RBAC (the brief models a single internal support desk; auth is intentionally omitted to prioritize core business rules and data integrity).
- Payment gateway integrations or shipping carrier label generation.
- Email/SMS notifications to customers.
- File/photo attachments on return requests.

---

## 10. Assumptions

1. **Currency**: Refund amounts are recorded in a single store currency (USD, formatted as decimal with 2 decimal places, `NUMERIC(12, 2)`).
2. **Case Normalization for Uniqueness**: `orderId` and `itemId` are trimmed before persistence so whitespace differences do not bypass the one-live-request-per-item rule.
3. **Soft-Removed Open Requests**: If an `OPEN` request is soft-removed (`removedAt IS NOT NULL`), it is no longer active on the desk and therefore does not block raising a new request for the same `(orderId, itemId)`.
4. **Reason Editable While Unlocked**: Return `reason` is treated as part of the request's editable intake details alongside customer and item fields while status is `OPEN` or `IN_REVIEW`, and is locked once decided (`APPROVED`, `REJECTED`, `COMPLETED`).

---

## 11. Edge Cases

- **Concurrent duplicate creation**: Two simultaneous `POST /api/requests` calls for the same `(orderId, itemId)` are serialized/guarded by the PostgreSQL partial unique index; one succeeds (`201`) and the second receives `409 DUPLICATE_LIVE_REQUEST`.
- **Editing `orderId`/`itemId` into an existing live conflict**: `PATCH /api/requests/[id]` on an `OPEN` or `IN_REVIEW` request that changes `(orderId, itemId)` to match another live request is rejected with `409 DUPLICATE_LIVE_REQUEST`.
- **Malformed UUID in route parameter**: Requests like `GET /api/requests/not-a-uuid` return `400 INVALID_ID` rather than `500`.
- **Invalid JSON request body**: Malformed JSON payloads return `400 INVALID_JSON` instead of crashing with `500`.
- **Empty search/filter result**: Returns `200` with `items: []`, `total: 0`, and renders a clear empty state with a "Clear filters" action.
