# ReturnDesk — System Design Document

## 1. Architecture Overview

ReturnDesk is a monolithic, full-stack TypeScript web application built on **Next.js (App Router)**. Rather than introducing unnecessary microservices or a separate API server, Next.js serves both the React UI (Server & Client Components) and the REST API (`src/app/api/**` Route Handlers) within a single deployable unit backed by **PostgreSQL** via **Prisma ORM**.

### Key Architectural Principles
1. **Strict Layer Separation**: HTTP parsing and response serialization live in Route Handlers; business rules and invariants live in pure domain/service modules; database queries and constraint handling live in the persistence/service boundary.
2. **Defense in Depth**: Input shape is validated by Zod schemas, state/business rules are checked by domain services, and core invariants (live uniqueness, resolution consistency, positive quantity, soft-delete state) are enforced by PostgreSQL constraints.
3. **Server-Driven Lists**: Search, status/reason filters, sorting, and pagination run as parameterized SQL queries via Prisma, returning only the requested slice and total metadata.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    Agent["Support Agent Browser (375px - Desktop)"]
    NextUI["Next.js App Router UI (React + Tailwind CSS)"]
    RouteHandlers["Next.js REST Route Handlers (/api/requests/**)"]
    Validation["Zod Request & Query Validators"]
    Domain["Domain Rules & Service Layer (return-rules.ts, request-service.ts)"]
    Prisma["Prisma ORM Client"]
    PG[("PostgreSQL Database (return_requests, notes, ref sequence)")]

    Agent --> NextUI
    NextUI -->|"fetch JSON (debounced search, actions)"| RouteHandlers
    RouteHandlers --> Validation
    Validation --> Domain
    Domain --> Prisma
    Prisma --> PG
```

---

## 3. Technology Decisions

| Choice | Selected | Rationale | Alternatives Considered |
| --- | --- | --- | --- |
| **Framework** | Next.js (App Router) + TypeScript | Unified full-stack React + REST API deployment on Vercel with zero extra CORS or service-hop overhead. | Separate Vite SPA + Express API (adds deployment & repo split without benefit at this scale). |
| **Database & ORM** | PostgreSQL + Prisma ORM + custom SQL migration | Type-safe queries and clean migrations via Prisma, augmented with raw SQL migration constraints for partial unique indexes and cross-column `CHECK`s. | Raw `pg` queries (more boilerplate); Drizzle ORM (also strong, Prisma chosen for migration ergonomics and familiar typing). |
| **Validation** | Zod | Composable runtime schemas shared across API inputs and TypeScript types, producing structured field-level `400` errors. | Manual `if/typeof` checks (error-prone and verbose). |
| **Styling** | Tailwind CSS | Rapid, consistent utility styling with clean responsive breakpoints (`375px` mobile cards to desktop tables). | Component library templates (discouraged by brief; custom Tailwind keeps UI focused). |
| **Testing** | Vitest + Playwright | Fast unit/API integration tests in Vitest (including real PostgreSQL constraint & concurrency tests) plus Playwright E2E browser verification. | Jest (slower ESM/TS setup compared to Vitest). |

---

## 4. Application Layers

1. **Presentation Layer (`src/app/**`, `src/components/**`)**
   - Pages: `/` (Dashboard), `/requests` (Desk listing), `/requests/new` (Intake form), `/requests/[id]` (Detail, timeline/notes, edit, lifecycle actions).
   - Shared UI primitives: status/reason badges, confirmation dialogs, approval resolution modal, toast/banner error alerts, responsive mobile sidebar/drawer.
2. **API Transport Layer (`src/app/api/**`)**
   - Parses route params (`id` UUID check), query parameters, and JSON bodies.
   - Delegates to service functions and maps thrown `AppError` or Prisma constraint errors into standardized JSON responses via `handleApiError`.
3. **Domain & Validation Layer (`src/lib/validation/**`, `src/lib/domain/**`)**
   - Pure, framework-agnostic rules: `ALLOWED_TRANSITIONS`, `EDITABLE_STATUSES`, `REMOVABLE_STATUSES`, `validateApprovalResolution`, sort field allowlist.
   - Easily unit-tested without database setup.
4. **Service & Persistence Layer (`src/lib/services/**`, `src/lib/db/**`)**
   - Orchestrates Prisma transactions, reference sequence generation (`nextval('return_request_ref_seq')`), PostgreSQL error code translation (`P2002` → `409 DUPLICATE_LIVE_REQUEST`), and active-record filtering (`removedAt: null`).

---

## 5. Request Lifecycle

```mermaid
stateDiagram-v2
    [*] --> OPEN : POST /api/requests
    OPEN --> IN_REVIEW : PATCH /status (IN_REVIEW)
    IN_REVIEW --> APPROVED : PATCH /status (APPROVED + resolution)
    IN_REVIEW --> REJECTED : PATCH /status (REJECTED)
    APPROVED --> COMPLETED : PATCH /status (COMPLETED)

    OPEN --> REMOVED : DELETE /api/requests/[id] (sets removed_at)
    REJECTED --> REMOVED : DELETE /api/requests/[id] (sets removed_at)

    COMPLETED --> [*] : Terminal
    REJECTED --> [*] : Terminal
    REMOVED --> [*] : Hidden from desk (persisted in DB)
```

---

## 6. Create-Request Sequence

```mermaid
sequenceDiagram
    actor Agent
    participant UI as Create Form UI
    participant API as POST /api/requests
    participant Service as request-service
    participant DB as PostgreSQL

    Agent->>UI: Submit customer, order, item, quantity, reason
    UI->>API: POST /api/requests (JSON)
    API->>API: Validate JSON & Zod schema
    alt Invalid input
        API-->>UI: 400 VALIDATION_ERROR
    else Valid input
        API->>Service: createReturnRequest(input)
        Service->>DB: Check active live request for (orderId, itemId)
        alt Existing live request found
            Service-->>API: throw ConflictError (DUPLICATE_LIVE_REQUEST)
            API-->>UI: 409 DUPLICATE_LIVE_REQUEST
        else No live conflict
            Service->>DB: Transaction: nextval('return_request_ref_seq') + INSERT return_requests
            alt Race condition hits idx_unique_live_order_item (P2002)
                DB-->>Service: Unique violation (23505)
                Service-->>API: throw ConflictError (DUPLICATE_LIVE_REQUEST)
                API-->>UI: 409 DUPLICATE_LIVE_REQUEST
            else Insert succeeds
                DB-->>Service: Created row (RD-000XX)
                Service-->>API: Return request DTO
                API-->>UI: 201 Created + request JSON
                UI-->>Agent: Redirect to /requests/[id]
            end
        end
    end
```

---

## 7. Approval Workflow

```mermaid
flowchart TD
    Start["Agent clicks Approve on IN_REVIEW request"] --> Modal["Open Approval Resolution Modal"]
    Modal --> Choice{"Selected Resolution?"}
    Choice -->|REFUND| RefundInput["Require Refund Amount > 0"]
    Choice -->|REPLACEMENT| NullRefund1["Refund Amount locked to null"]
    Choice -->|STORE_CREDIT| NullRefund2["Refund Amount locked to null"]

    RefundInput --> Submit["PATCH /api/requests/[id]/status"]
    NullRefund1 --> Submit
    NullRefund2 --> Submit

    Submit --> ServerCheck{"Server Checks: Status is IN_REVIEW? Resolution valid?"}
    ServerCheck -->|Status != IN_REVIEW| Err409["409 INVALID_STATUS_TRANSITION"]
    ServerCheck -->|Invalid Resolution/Amount| Err400["400 INVALID_RESOLUTION"]
    ServerCheck -->|Valid| DBUpdate["PostgreSQL UPDATE (protected by CHECK constraint)"]
    DBUpdate --> Done["200 OK - Request APPROVED & Locked from edits"]
```

---

## 8. Error-Handling Strategy

All route handlers wrap execution in a centralized `withErrorHandling` / `handleApiError(error)` utility:
- Custom `AppError` subclasses (`BadRequestError`, `NotFoundError`, `ConflictError`) carry `statusCode`, `code`, `message`, and optional `details`.
- Zod validation failures map to `400 VALIDATION_ERROR` with flattened field errors.
- Prisma `P2002` (unique violation) on `(order_id, item_id)` maps to `409 DUPLICATE_LIVE_REQUEST`.
- Prisma `P2025` (record not found) maps to `404 REQUEST_NOT_FOUND`.
- Unexpected errors are logged server-side (`console.error`) and return a generic `500 INTERNAL_SERVER_ERROR` JSON envelope without leaking stack traces or SQL internals.

---

## 9. Concurrency Considerations

- **Duplicate Live Requests**: Checking `findFirst` before `insert` provides fast, clear UX, while the PostgreSQL partial unique index `idx_unique_live_order_item` serves as the atomic concurrency barrier under parallel requests.
- **Status Transitions & Locking**: Status updates and edits check the current persisted row status inside a database transaction (`UPDATE ... WHERE id = $1 AND removed_at IS NULL` after reading or conditional update) so concurrent transition/edit races cannot leave inconsistent state, reinforced by PostgreSQL `CHECK` constraints (`chk_return_requests_resolution_consistency`, `chk_return_requests_soft_delete_status`).
- **Reference Number Generation**: Powered by PostgreSQL `nextval('return_request_ref_seq')`, guaranteeing uniqueness without retry loops or lock contention on `MAX(reference)`.

---

## 10. Deployment Architecture

- **Application Host**: Vercel (Next.js App Router serverless/node runtime).
- **Database Host**: Neon Managed PostgreSQL (`DATABASE_URL` with SSL `sslmode=require`).
- **Build & Migration Flow**:
  1. `npx prisma migrate deploy` applies all SQL migrations (including constraints and partial unique index) to the Neon database.
  2. `npm run db:seed` populates initial realistic records if starting fresh.
  3. `next build` compiles the production bundle.
