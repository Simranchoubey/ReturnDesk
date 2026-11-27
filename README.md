# ReturnDesk

**ReturnDesk** is an internal returns-management application built for an e-commerce support team. Support agents use ReturnDesk to log customer return requests against orders, move them through a strictly enforced review lifecycle, record approved resolutions (refund, replacement, or store credit), maintain chronological internal notes, and remove eligible requests from the active desk without destroying audit history in PostgreSQL.

> **Deployment Status:** Not yet deployed to a public URL (built and fully verified locally with PostgreSQL 16; deployment ready for Vercel + Neon PostgreSQL).
> **Actual Development Time:** Approximately 3.5 hours across requirements analysis, database schema & constraint design, REST API implementation, frontend UI, seed script, Vitest integration tests, and Playwright E2E tests.

---

## Features

- **Live Support Dashboard**: Real-time counts across all lifecycle states (`OPEN`, `IN_REVIEW`, `APPROVED`, `REJECTED`, `COMPLETED`) and recent active requests computed directly from PostgreSQL.
- **Server-Side Listing & Search**: Debounced search across customer name, customer email, order ID, and auto-generated request reference (`RD-XXXXX`), combined with status filtering, reason filtering, allowlisted sorting, and pagination executed in PostgreSQL.
- **Strict Lifecycle Enforcement (BR-01)**: Enforces `OPEN → IN_REVIEW → APPROVED / REJECTED` and `APPROVED → COMPLETED` on the server; `REJECTED` and `COMPLETED` are terminal.
- **Resolution & Refund Validation (BR-02)**: Approvals require `REFUND` (with `refundAmount > 0`), `REPLACEMENT` (`refundAmount = null`), or `STORE_CREDIT` (`refundAmount = null`), protected by both backend logic and a PostgreSQL `CHECK` constraint.
- **One Live Request Per Order Item (BR-03)**: Enforced via both application checks and a PostgreSQL partial unique index (`WHERE status NOT IN ('REJECTED', 'COMPLETED') AND removed_at IS NULL`) to prevent race-condition duplicates.
- **Locked Once Decided (BR-04)**: Requests in `APPROVED`, `REJECTED`, or `COMPLETED` cannot have customer or item details edited, while internal notes remain appendable.
- **Soft Removal (BR-05)**: Only `OPEN` and `REJECTED` requests can be removed from the active desk (`removed_at` timestamp); records remain preserved in PostgreSQL.
- **Immutable Chronological Notes (BR-06)**: Append-only internal notes with no edit or delete endpoints.
- **Responsive UI**: Works smoothly from `375px` mobile viewports up to desktop screens.

---

## Technology Stack

- **Frontend**: Next.js (App Router), React, TypeScript, Tailwind CSS
- **Backend**: Node.js, Next.js Route Handlers (REST API)
- **Database**: PostgreSQL, Prisma ORM, SQL Migrations
- **Validation**: Zod + PostgreSQL `CHECK` & partial unique constraints
- **Testing**: Vitest (unit & database integration tests), Playwright (end-to-end tests)
- **Deployment Target**: Vercel (Next.js) + Neon (PostgreSQL)

---

## Architecture Overview

ReturnDesk uses a clean, layered Next.js App Router architecture:
- `src/app/` — App Router pages and REST API route handlers (`/api/requests/**`, `/api/health`)
- `src/lib/domain/` — Pure business rules, state machine transitions, and approval validators
- `src/lib/validation/` — Zod schemas for inputs, query parameters, and UUIDs
- `src/lib/services/` — Database-backed domain services managing transactions and Prisma queries
- `src/lib/errors/` — Centralized typed `AppError` hierarchy and HTTP/Prisma error mapper
- `src/components/` — Reusable UI components (status badges, modals, forms, responsive shell)

Full documentation is available in [`docs/`](docs/):
- [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md)
- [`docs/DESIGN.md`](docs/DESIGN.md)
- [`docs/DATABASE.md`](docs/DATABASE.md)
- [`docs/API.md`](docs/API.md)
- [`docs/BUSINESS_RULES.md`](docs/BUSINESS_RULES.md)
- [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md)
- [`docs/QA_REPORT.md`](docs/QA_REPORT.md)
- [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)

---

## Local Installation & Setup

### Prerequisites
- Node.js `>= 20.x`
- npm `>= 10.x`
- PostgreSQL `>= 15.x` (local installation, Postgres.app, Docker, or Neon)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy the example file and set your PostgreSQL connection string:
```bash
cp .env.example .env
```
Required variable in `.env`:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/returndesk?schema=public"
```

### 3. Database Setup & Migrations
Create the PostgreSQL database (if not already created) and apply Prisma migrations:
```bash
npx prisma migrate deploy
```
*(For local development when iterating on schema: `npx prisma migrate dev`)*

### 4. Seed the Database
Populate a clean database with 30+ realistic return requests covering all statuses, reasons, resolutions, and chronological notes:
```bash
npm run db:seed
```

### 5. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Testing Commands

```bash
# Run unit and database integration tests
npm test

# Run Playwright end-to-end tests
npm run test:e2e

# Typecheck & lint
npm run lint
npm run build
```

---

## Deployment Instructions (Vercel + Neon)

1. Provision a PostgreSQL database on [Neon](https://neon.tech) and copy its pooled/direct connection string (`?sslmode=require`).
2. Run migrations and seed against the production database:
   ```bash
   DATABASE_URL="<your-neon-url>" npx prisma migrate deploy
   DATABASE_URL="<your-neon-url>" npm run db:seed
   ```
3. Import the GitHub repository into [Vercel](https://vercel.com), configure `DATABASE_URL` in Project Environment Variables, and deploy.

---

## Key Design Decisions & Assumptions

1. **PostgreSQL Partial Unique Index + Sequence**: A PostgreSQL partial unique index (`WHERE status NOT IN ('REJECTED', 'COMPLETED') AND removed_at IS NULL`) guarantees BR-03 even under concurrent `POST` requests, while a PostgreSQL sequence (`return_request_ref_seq`) generates human-readable `RD-00001` references without collisions.
2. **Soft-Removed `OPEN` Requests**: If an agent soft-removes an `OPEN` request (`removed_at IS NOT NULL`), it is excluded from active desk queries and does not block raising a new request for that `(order_id, item_id)`.
3. **Single Currency (`NUMERIC(12, 2)`)**: Monetary refund amounts use exact decimal precision in PostgreSQL (never floating-point `FLOAT`/`DOUBLE`) and are formatted in USD.
4. **Internal Desk Scope**: Per the brief, authentication/multi-tenancy is omitted so engineering focus remains on workflow integrity, relational constraints, REST semantics, and responsive UX.

## Known Limitations
- No multi-agent authentication or audit log of *which* agent authored each note (can be added cleanly via an `agents` table and auth middleware).
- Deployment to a public URL requires external hosting credentials (Vercel/Neon) not provisioned in the local environment.
