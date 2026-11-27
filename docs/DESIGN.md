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

---

## 11. Professional SaaS Design System & UI Architecture

### 11.1 Visual Direction & Design Philosophy

ReturnDesk is designed as a **genuine, high-density internal SaaS operations tool**, avoiding the generic aesthetics of off-the-shelf admin templates. The visual language emphasizes clarity, speed, and cognitive ease for support agents managing high volumes of customer disputes:

- **Neutral Backgrounds**: Canvas utilizes subtle `bg-slate-50` with high-contrast `bg-white` cards and containers.
- **Strong Typography Hierarchy**: Tight, disciplined font scaling from `text-[11px]` metadata and monospace references (`font-mono`) up to `text-2xl font-bold tracking-tight` headers.
- **Restrained Accent Colors**: Color is reserved exclusively for semantic signals (status, errors, interactive calls-to-action).
- **Subtle Elevation & Borders**: Soft `border-slate-200` with `shadow-2xs` and `shadow-xs` replace harsh drop shadows.
- **Zero Decorative Fluff**: Avoids gratuitous gradients, floating blob animations, and excessive empty cards.

---

### 11.2 Design Tokens & Status Color Specifications

In accordance with Prompt 6 specifications, all request statuses map to accessible, high-contrast color tokens:

| Request Status | Semantics & Meaning | Token Palette (Tailwind) | Visual Indicator |
| :--- | :--- | :--- | :--- |
| `OPEN` | Neutral / Blue — Newly received, awaiting triage | `bg-blue-50 text-blue-700 ring-blue-600/20` | Solid Blue dot (`bg-blue-600`) |
| `IN_REVIEW` | Amber — Active agent investigation underway | `bg-amber-50 text-amber-800 ring-amber-600/25` | Solid Amber dot (`bg-amber-600`) |
| `APPROVED` | Green — Return accepted, resolution decided | `bg-emerald-50 text-emerald-800 ring-emerald-600/20` | Solid Emerald dot (`bg-emerald-600`) |
| `REJECTED` | Red — Dispute rejected, terminal state | `bg-rose-50 text-rose-800 ring-rose-600/20` | Solid Rose dot (`bg-rose-600`) |
| `COMPLETED` | Dark Green / Neutral Green — Fulfilled, closed | `bg-emerald-950/5 text-emerald-900 ring-emerald-800/20` | Dark Green dot (`bg-emerald-800`) |

---

### 11.3 Component Library Inventory

The UI is built entirely from modular, reusable components adhering to DRY principles:

1. **`Sidebar` (`src/components/layout/Sidebar.tsx`)**:
   - Fixed desktop navigation bar and mobile drawer contents.
   - Houses ReturnDesk logo, operational status badge, main navigation links (`Dashboard`, `Return Requests`, `New Request`), queue shortcuts (`Open Queue`, `In Review`, `Approved`, `Rejected`), and system status indicator.
2. **`TopNav` (`src/components/layout/TopNav.tsx`)**:
   - Header with active section indicator, quick search link, mobile drawer trigger, and global "+ New Request" button.
3. **`PageHeader` (`src/components/ui/PageHeader.tsx`)**:
   - Standardized page header supporting breadcrumbs, page title, description, badge slots, and actionable toolbar buttons.
4. **`Button` (`src/components/ui/Button.tsx`)**:
   - Unified button primitive with variants (`primary`, `secondary`, `outline`, `ghost`, `danger`), sizes (`xs`, `sm`, `md`, `lg`), and built-in loading spinner (`loading={true}`).
5. **`StatusBadge` & `ReasonBadge` (`src/components/ui/StatusBadge.tsx`)**:
   - Strict status indicators with accessible contrast ratios and colored dot badges.
6. **`SearchInput` (`src/components/ui/SearchInput.tsx`)**:
   - Debounced search input with left search icon and one-click clear button (`X`).
7. **`Pagination` (`src/components/ui/Pagination.tsx`)**:
   - Server-side pagination controls showing "Showing X to Y of Z records", previous/next navigation buttons, and page indicators.
8. **`FormField`, `Input`, `Select`, `Textarea` (`src/components/ui/FormField.tsx`)**:
   - Accessible form wrappers with label, optional/required asterisk, helper text, and validation error states.
9. **`Modal` & `ConfirmDialog` (`src/components/ui/Modal.tsx`, `ConfirmDialog.tsx`)**:
   - Accessible dialogs supporting backdrop click, Escape key navigation, header title/description, and custom footer action buttons.
10. **`Toast` (`src/components/ui/Toast.tsx`)**:
    - Context-driven notification system (`useToast().success`, `.error`, `.info`) rendering slide-in alert notifications at the viewport corner.
11. **`Skeleton`, `TableSkeleton`, `CardSkeleton` (`src/components/ui/Skeleton.tsx`)**:
    - Subtle pulsing loading states for cards and data tables during server fetches.
12. **`EmptyState` (`src/components/ui/EmptyState.tsx`)**:
    - Clean empty-view placeholder with icon, title, description, and primary CTA.
13. **`ErrorState` (`src/components/ui/ErrorState.tsx`)**:
    - Error display with error message, error code, and retry trigger.
14. **`NotesTimeline` (`src/components/requests/NotesTimeline.tsx`)**:
    - Chronological audit stream displaying agent timestamped notes with append-only integrity notices and an integrated note submission form.

---

### 11.4 Screen Layouts & Information Density

1. **Overview Dashboard (`/`)**:
   - **Metrics Grid**: Clean 6-column grid displaying live counts for Total Active, Open, In Review, Approved, Rejected, and Completed with direct queue links.
   - **Recent Requests Feed**: Compact list of the latest return requests, item quantities, and timestamps.
   - **Real Database Records**: Zero placeholder mock data; all metrics hydrate directly from `/api/requests/stats`.
2. **All Requests Listing (`/requests`)**:
   - **High Density Controls**: Combined search bar, status filter, reason filter, and sort selector in a compact 12-column bar.
   - **Table View ($\ge 640\text{px}$)**: Dense tabular format with sortable headers (`Reference`, `Status`, `Customer`, `Order & Item`, `Reason`, `Created`).
   - **Mobile Cards ($< 640\text{px}$)**: Stacked responsive cards displaying essential identifiers and status badges without horizontal truncation.
   - **Active Filter Reset**: Real-time counter showing matching records with a one-click reset action.
3. **Create Request Intake (`/requests/new`)**:
   - Clean 2-column structured form with distinct Customer Information and Order & Product Details sections.
   - Client-side and server-side validation feedback; redirects to dossier with success toast on submission.
4. **Request Details Dossier (`/requests/[id]`)**:
   - **Decision & Lifecycle Card**: Displays current status and approved resolution details. Highlights edit lock rules when status is locked (`APPROVED`, `REJECTED`, `COMPLETED`).
   - **Customer & Order Cards**: Customer contact details, order ID, product SKU, item description, and quantity.
   - **Operations Log**: Dedicated right-hand timeline (`NotesTimeline`) displaying immutable chronological agent notes.
   - **Lifecycle Actions Toolbar**: Contextual action buttons based strictly on `getLegalActions(request.status)`.

---

### 11.5 Responsive Breakpoints & Viewport Testing

The design system has been verified across four standardized viewport tiers:
- **Mobile (`375px`)**: Slide-out navigation drawer via hamburger menu; table degrades gracefully into touch-friendly cards; stacked modal action buttons.
- **Tablet (`768px`)**: Tabular data view with horizontal overflow scroll; 3-column metric cards; side-by-side modal footers.
- **Laptop (`1024px`)**: Fixed 256px (`w-64`) desktop sidebar; top navigation bar; 12-column grid layout (7-col dossier details, 5-col operations log).
- **Desktop (`1440px`)**: Centered max-width container (`max-w-7xl`); expansive high-density table view with all columns visible without horizontal scrolling.
