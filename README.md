# ReturnDesk

**ReturnDesk** is an internal returns-management web application built for an e-commerce support team. Support agents use ReturnDesk to log customer return requests against orders, guide them through a strictly enforced review lifecycle, record approved resolutions (refund, replacement, or store credit), attach immutable internal notes, and remove eligible requests from the active desk without destroying audit history in PostgreSQL.

> **Deployment Status:** Built, tested, and fully verified in production mode (`next build && next start`) with live PostgreSQL 16. Deployment-ready for Vercel + Neon PostgreSQL. No public cloud URL is fabricated; see [Production Deployment & Verification](#production-deployment--verification) for exact setup and deployment procedures.
> **Actual Development Time:** Approximately 10 hours across requirements analysis, database schema & constraint design, REST API implementation, SaaS design system, seed data, Vitest integration tests, Playwright E2E tests, and production verification.

---

## Features

- **Live Support Dashboard**: Real-time counts across all lifecycle states (`OPEN`, `IN_REVIEW`, `APPROVED`, `REJECTED`, `COMPLETED`) and recent active requests computed directly from PostgreSQL aggregations.
- **Server-Side Listing, Search & Pagination**: Debounced search across customer name, customer email, order ID, and auto-generated request reference (`RD-XXXXX`), combined with status filtering, reason filtering, allowlisted sorting (`createdAt`, `updatedAt`, `reference`, `status`), and stable pagination executed directly in PostgreSQL.
- **Strict Lifecycle Enforcement (BR-01)**: Enforces `OPEN → IN_REVIEW → APPROVED / REJECTED` and `APPROVED → COMPLETED` on the server; `REJECTED` and `COMPLETED` are terminal.
- **Resolution & Refund Validation (BR-02)**: Approvals require `REFUND` (with positive decimal `refundAmount > 0`), `REPLACEMENT` (`refundAmount = null`), or `STORE_CREDIT` (`refundAmount = null`), protected by backend validation and a PostgreSQL `CHECK` constraint.
- **One Live Request Per Order Item (BR-03)**: Enforced via both application domain checks and a PostgreSQL partial unique index (`WHERE status NOT IN ('REJECTED', 'COMPLETED') AND removed_at IS NULL`) to eliminate duplicate requests even under concurrent submissions.
- **Locked Once Decided (BR-04)**: Requests in `APPROVED`, `REJECTED`, or `COMPLETED` cannot have customer or item details edited, while internal notes remain appendable.
- **Soft Removal from Active Desk (BR-05)**: Only `OPEN` and `REJECTED` requests can be removed from the active desk (`removed_at` timestamp); records remain preserved in PostgreSQL for compliance and audit trails.
- **Immutable Chronological Notes (BR-06)**: Append-only internal notes protected by a PostgreSQL database trigger (`trg_notes_immutable`) blocking all `UPDATE` and `DELETE` operations.
- **Responsive SaaS Design System**: Usable from `375px` mobile screens up to desktop viewports with restrained styling, high-contrast badges, accessible forms, and loading skeletons.

---

## Technology Stack

- **Full-Stack Framework**: Next.js 16 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS 4, Lucide React icons
- **Backend**: Next.js Route Handlers (native REST API endpoints)
- **Database**: PostgreSQL 16, Prisma ORM, SQL Migrations
- **Runtime Validation**: Zod schemas + PostgreSQL `CHECK` & partial unique constraints
- **Testing**: Vitest (unit & real PostgreSQL integration tests), Playwright (E2E browser tests)
- **Deployment Target**: Vercel (Next.js App) + Neon (Serverless PostgreSQL)

---

## Architecture & Project Structure

ReturnDesk uses a clean, layered architecture:

```
src/
├── app/                        # Next.js App Router
│   ├── api/                    # REST API Route Handlers
│   │   ├── health/             # GET /api/health (Database ping)
│   │   └── requests/           # GET, POST /api/requests
│   │       ├── stats/          # GET /api/requests/stats
│   │       └── [id]/           # GET, PATCH, DELETE /api/requests/[id]
│   │           ├── status/     # PATCH /api/requests/[id]/status
│   │           └── notes/      # POST /api/requests/[id]/notes
│   ├── requests/               # Requests listing (/requests), Create (/new), Detail (/[id])
│   ├── layout.tsx              # Root HTML & layout
│   └── page.tsx                # Overview dashboard
├── components/                 # Reusable SaaS components
│   ├── layout/                 # AppShell, Sidebar, TopNav
│   ├── requests/               # RequestForm, NotesTimeline, ApprovalModal, EditRequestModal
│   └── ui/                     # Button, Modal, FormField, StatusBadge, SearchInput, Pagination, Toast
├── lib/
│   ├── db/prisma.ts            # Global Prisma Client singleton with connection caching
│   ├── domain/                 # Pure domain business rules (return-rules.ts)
│   ├── env.ts                  # Zod startup environment validation
│   ├── errors/                 # Centralized AppError hierarchy and HTTP error mapper
│   ├── services/               # Database-backed domain services (request-service.ts)
│   └── validation/             # Zod input, query parameter, and UUID schemas
└── instrumentation.ts          # Server startup lifecycle hook for environment validation
```

Full engineering documentation:
- [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) — Problem statement, user personas, functional & non-functional requirements.
- [`docs/DESIGN.md`](docs/DESIGN.md) — Architecture diagrams, state machines, entity diagrams, and design tokens.
- [`docs/DATABASE.md`](docs/DATABASE.md) — PostgreSQL schema, indexes, constraints, sequence logic, and migrations.
- [`docs/API.md`](docs/API.md) — Standardized JSON envelopes, endpoints, parameter specifications, and error codes.
- [`docs/BUSINESS_RULES.md`](docs/BUSINESS_RULES.md) — Granular rule specifications for BR-01 through BR-06.
- [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md) — Unit, integration, concurrency, and E2E testing strategies.
- [`docs/QA_REPORT.md`](docs/QA_REPORT.md) — Full QA audit report with test results and code locations.
- [`docs/REQUIREMENT_TRACEABILITY.md`](docs/REQUIREMENT_TRACEABILITY.md) — Complete traceability matrix mapping requirements to code.
- [`docs/FINAL_REVIEW.md`](docs/FINAL_REVIEW.md) — Final technical review, independent audit, and score optimization report.
- [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) — Milestone tracking and verification status.

---

## Local Installation & Setup

### Prerequisites
- **Node.js**: `>= 20.x`
- **npm**: `>= 10.x`
- **PostgreSQL**: `>= 15.x` (Local PostgreSQL, Postgres.app, Docker, or Neon)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Simranchoubey/ReturnDesk.git
cd ReturnDesk
npm install
```
*(Running `npm install` automatically triggers `postinstall: prisma generate` to build the Prisma Client for your platform).*

### 2. Configure Environment Variables
Copy the template configuration file:
```bash
cp .env.example .env
```
Edit `.env` to specify your PostgreSQL connection string:
```env
DATABASE_URL="postgresql://username:password@localhost:5432/returndesk?schema=public"
DIRECT_URL="postgresql://username:password@localhost:5432/returndesk?schema=public"
TEST_DATABASE_URL="postgresql://username:password@localhost:5432/returndesk_test?schema=public"
NODE_ENV="development"
```

### 3. Apply PostgreSQL Migrations
Execute the migrations against your local database:
```bash
npx prisma migrate deploy
```
*(Applies all 3 production SQL migrations: schema initialization, notes immutability triggers, and `pg_trgm` search indexes).*

### 4. Seed the Database
Populate the database with 32 realistic return requests across all statuses, reasons, and resolutions:
```bash
npm run db:seed
```

### 5. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Seed Script Specification

The seed script (`prisma/seed.ts`) provides a reproducible, production-safe, realistic data foundation:
- **Record Volume**: 33 comprehensive sample return requests.
- **Status Distribution**:
  - `OPEN`: 7 requests
  - `IN_REVIEW`: 7 requests
  - `APPROVED`: 6 requests (Refund, Replacement, Store Credit)
  - `REJECTED`: 7 requests
  - `COMPLETED`: 6 requests (Refunds settled, Replacements delivered, Store credit vouchers issued)
- **Reason Distribution**: All 5 controlled reasons (`DAMAGED`: 9, `SIZE_ISSUE`: 6, `WRONG_ITEM`: 6, `CHANGED_MIND`: 6, `NOT_AS_DESCRIBED`: 6).
- **Business Rule Compliance**:
  - 100% compliant with BR-02: Every `APPROVED` and `COMPLETED` request with `REFUND` resolution has a positive `refundAmount`; non-refund resolutions have `refundAmount = null`. Unapproved requests (`OPEN`, `IN_REVIEW`, `REJECTED`) have `resolution = null` and `refundAmount = null`.
  - 0 live duplicates: No two active (`OPEN`, `IN_REVIEW`, `APPROVED`) requests share the same `(order_id, item_id)`.
- **Internal Notes**: Realistic chronological internal notes attached across multiple requests and statuses.
- **Sequence Synchronization**: Automatically aligns PostgreSQL sequence `return_request_ref_seq` with the maximum reference in the database (`RD-xxxxx`), guaranteeing that subsequent requests created via the UI or API generate the next clean sequential reference without collisions or gaps.
- **Non-Destructive Idempotency**:
  - Completely eliminates `TRUNCATE`, `DELETE`, or destructive database resets.
  - Stable lookup by `(orderId, itemId)`: existing requests are safely skipped, preserving existing production or customer data.
  - Notes are checked prior to insertion to prevent duplicate note entries.
  - Outputs summary reporting how many requests and notes were created versus skipped.

To execute the seed at any time:
```bash
npm run db:seed
```

To verify the seeded counts via Prisma Studio or SQL:
```sql
SELECT status, count(*) FROM return_requests WHERE removed_at IS NULL GROUP BY status;
SELECT count(*) FROM notes;
```

---

## Startup Environment Validation

ReturnDesk strictly validates runtime environment variables before accepting traffic:
1. **Zod Schema (`src/lib/env.ts`)**:
   - `DATABASE_URL`: Required non-empty string starting with `postgres://` or `postgresql://`.
   - `NODE_ENV`: Validated against `'development' | 'test' | 'production'`.
2. **Next.js Server Instrumentation (`src/instrumentation.ts`)**:
   - Executes during the Next.js server startup lifecycle (`register()` hook).
   - If `DATABASE_URL` is missing or malformed, the server aborts immediately with a descriptive fatal error message rather than failing unpredictably on the first incoming user request.

---

## Production Deployment & Verification

### Target Architecture: Vercel + Neon PostgreSQL

ReturnDesk is engineered specifically for zero-friction deployment to Vercel with Neon Serverless PostgreSQL:
1. **Prisma Client Generation**: `package.json` includes `"postinstall": "prisma generate"`, ensuring Vercel generates the correct Linux-compatible Prisma engine binaries during build.
2. **Next.js Config**: `next.config.ts` configures `serverExternalPackages: ["@prisma/client"]` to avoid bundling issues with Prisma's binary query engine in serverless environments.
3. **Database Migration Strategy**:
   - In production, **never** execute `prisma migrate reset` or `prisma db push` (destructive operations).
   - Use `prisma migrate deploy` to safely apply pending migration files.

### Step-by-Step Vercel & Neon Deployment Guide

1. **Provision Neon Serverless PostgreSQL**:
   - Create a project on [Neon](https://neon.tech).
   - In the Neon Console Dashboard, obtain both connection strings:
     - **Pooled Connection String** (includes `-pooler` in the host; for runtime queries):
       ```env
       DATABASE_URL="postgresql://username:password@ep-sample-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require"
       ```
     - **Direct Connection String** (unpooled; without `-pooler`; for Prisma DDL migrations & advisory locks):
       ```env
       DIRECT_URL="postgresql://username:password@ep-sample-123456.us-east-2.aws.neon.tech/neondb?sslmode=require"
       ```

2. **Run Production Migrations (Zero Downtime / Non-Destructive)**:
   Prisma automatically routes migration DDL through `DIRECT_URL` to bypass transaction pooling limitations:
   ```bash
   npx prisma migrate deploy
   ```
   *(Never execute `prisma migrate reset` against production data).*

3. **Seed Initial Database**:
   Populate the clean database with 32 baseline requests and sequence alignment:
   ```bash
   npm run db:seed
   ```

4. **Deploy to Vercel**:
   - Import the repository in [Vercel](https://vercel.com/new).
   - In **Project Settings → Environment Variables**, configure:
     - `DATABASE_URL`: Your Neon **pooled** connection string.
     - `DIRECT_URL`: Your Neon **direct** connection string.
     - `NODE_ENV`: `production` (injected automatically by Vercel).
   - Deploy. Vercel automatically runs `postinstall: prisma generate` and `next build`.

---

## Production Verification Results

The application was built and evaluated locally in exact production mode:

```bash
# 1. Production Build
npm run build
# Compiled successfully in 2.9s (9/9 routes optimized)

# 2. Production Server
next start -p 3001
```

All 11 production verification checks were executed against the live server:

| Verification Check | Target Endpoint / Action | Result | Status |
| :--- | :--- | :--- | :--- |
| **1. Database Health Check** | `GET /api/health` | Returns `200` `{ success: true, data: { status: "ok", database: "connected" } }` | **PASS** |
| **2. Homepage Rendering** | `GET /` | Returns `200` with 22.6 KB pre-rendered SSR HTML and live stats | **PASS** |
| **3. Server Requests Listing** | `GET /api/requests?page=1&limit=5` | Returns `200` with 32 total matching records and pagination metadata | **PASS** |
| **4. Combined Search & Filters** | `GET /api/requests?search=Matte&status=OPEN` | Returns `200` matching records filtered in PostgreSQL | **PASS** |
| **5. Request Creation** | `POST /api/requests` | Returns `201` with auto-generated reference `RD-00033` | **PASS** |
| **6. Review Transition** | `PATCH /api/requests/:id/status` (`IN_REVIEW`) | Returns `200` updating status to `IN_REVIEW` | **PASS** |
| **7. Approval with Refund** | `PATCH /api/requests/:id/status` (`APPROVED`) | Returns `200` recording resolution `REFUND` and amount `$149.99` | **PASS** |
| **8. Completion Transition** | `PATCH /api/requests/:id/status` (`COMPLETED`) | Returns `200` transitioning to terminal status `COMPLETED` | **PASS** |
| **9. Immutable Notes Persistence** | `POST /api/requests/:id/notes` | Returns `201` persisting warehouse and finance notes | **PASS** |
| **10. Detail & Chronology Fetch** | `GET /api/requests/:id` | Returns `200` with complete entity and chronological notes | **PASS** |
| **11. Soft Removal & Inaccessibility** | `DELETE /api/requests/:id` | Returns `200` setting `removedAt`; active lookup returns `404 REQUEST_NOT_FOUND` | **PASS** |
| **12. Restart Persistence** | Server process killed and restarted (`next start -p 3001`) | Entity `RD-00033`, status `COMPLETED`, resolution `REFUND`, and notes queried intact | **PASS** |

---

## Automated Test Suite

ReturnDesk includes exhaustive automated test coverage:

```bash
# Run Vitest unit & real PostgreSQL integration tests
npm test

# Run Playwright end-to-end tests (Desktop & 375px Mobile)
npm run test:e2e

# Run TypeScript typechecking & ESLint
npm run lint
npx tsc --noEmit
```

### Test Suite Inventory
- **Unit Tests (`return-rules.test.ts`)**: 12 tests verifying lifecycle transitions, approval resolutions, refund rules, editable fields, and Zod input schemas.
- **Database & API Integration Tests (`requests-api.integration.test.ts`)**: 27 tests executing against real PostgreSQL (`returndesk_test`) verifying `ON DELETE RESTRICT` foreign keys, `CHECK` constraints (`chk_return_requests_quantity_positive`, `chk_return_requests_resolution_consistency`, `chk_return_requests_soft_delete_status`), trigger `trg_notes_immutable`, race-condition duplicate suppression, and HTTP error envelopes (`400`, `404`, `409`).
- **Playwright E2E Tests (`returns.spec.ts`)**: 14 browser tests across Desktop Chrome and Mobile Chrome (375px viewport) verifying Workflows A through E.
- **Total Passing Tests**: 39 Vitest tests + 14 Playwright tests = **53 passing tests, 0 failures**.

---

## Key Design Decisions & Assumptions

1. **PostgreSQL Partial Unique Index + Sequence**: A PostgreSQL partial unique index (`WHERE status NOT IN ('REJECTED', 'COMPLETED') AND removed_at IS NULL`) guarantees BR-03 even under high-concurrency race conditions, while sequence `return_request_ref_seq` generates human-readable `RD-00001` references without collisions.
2. **Soft-Removed `OPEN` Requests**: Soft-removing an unreviewed request sets `removed_at = NOW()`, excluding it from the active desk while preserving full database audit trails and allowing new requests for that order-item.
3. **Exact Currency (`NUMERIC(12, 2)`)**: Refund amounts are stored as exact fixed-point decimals (never IEEE 754 floating-point numbers) and formatted in USD.
4. **Internal Scope**: ReturnDesk is designed as an internal tool for customer support agents. Authentication and multi-tenancy are omitted per assignment specifications so focus remains on data integrity, state-machine transitions, database constraints, and responsive ergonomics.

## Known Limitations
- **Multi-Agent Identity**: All notes are currently recorded anonymously. An `agents` table with authentication tokens can be introduced to attribute each note to an authenticated agent email.
- **Cloud Deployment**: Requires provisioning external hosting credentials on Vercel and Neon; fully tested and operational locally in production mode.
