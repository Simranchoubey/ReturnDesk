# ReturnDesk — Implementation Plan

Status tracking legend: `Not started` | `In progress` | `Implemented` | `Tested`

| Phase | Feature / Work Item | Status | Notes |
| --- | --- | --- | --- |
| **1. Documentation** | Product requirements (`docs/REQUIREMENTS.md`) | Tested | Completed before implementation; matches live behavior |
| **1. Documentation** | System design & Mermaid diagrams (`docs/DESIGN.md`) | Tested | Architecture, lifecycle, create & approval flows |
| **1. Documentation** | Database schema & ER diagram (`docs/DATABASE.md`) | Tested | Includes check constraints & partial unique index |
| **1. Documentation** | REST API spec (`docs/API.md`) | Tested | Request/response shapes & error codes |
| **1. Documentation** | Business rules spec (`docs/BUSINESS_RULES.md`) | Tested | BR-01 through BR-06 |
| **1. Documentation** | Test plan (`docs/TEST_PLAN.md`) | Tested | Unit, integration, concurrency & E2E matrix |
| **2. Project Setup** | Initialize Next.js App Router + TypeScript + Tailwind | Tested | Clean `create-next-app` setup; zero build warnings |
| **2. Project Setup** | Environment validation & `.env.example` | Tested | Validates `DATABASE_URL` via Zod on startup |
| **3. Database** | Install/configure PostgreSQL & Prisma ORM | Tested | Local PostgreSQL 16 + Neon compatibility |
| **3. Database** | Create Prisma schema + SQL constraints & partial unique index | Tested | `return_requests`, `notes`, `return_request_ref_seq`, check constraints |
| **4. Domain & API** | Centralized errors, Zod schemas, domain rules (`BR-01`–`BR-06`) | Tested | Pure domain transition matrix & approval validation |
| **4. Domain & API** | `POST /api/requests` & `GET /api/requests` (search/filter/sort/page) | Tested | Server-side Postgres filtering, sorting allowlist, debounced search |
| **4. Domain & API** | `GET /api/requests/stats` & `GET /api/health` | Tested | Live database aggregation across all statuses |
| **4. Domain & API** | `GET / PATCH / DELETE /api/requests/[id]` | Tested | Retrieve detail, edit unlocked fields, soft removal with `removedAt` |
| **4. Domain & API** | `PATCH /api/requests/[id]/status` & `POST /api/requests/[id]/notes` | Tested | Legal status transitions, resolution recording, append-only notes |
| **5. Frontend UI** | Responsive app shell & navigation (down to 375px) | Tested | Mobile drawer, responsive header, tested at 375px viewport |
| **5. Frontend UI** | Dashboard screen (live DB metrics & recent requests) | Tested | Live metrics, recent requests table, refresh action |
| **5. Frontend UI** | Requests listing (debounced search, filters, sorting, paging, states) | Tested | Desktop table, mobile card view, debounced input, URL sync |
| **5. Frontend UI** | Create request form | Tested | Form validation, auto-generated reference, error banner |
| **5. Frontend UI** | Request detail screen (edit, lifecycle actions, approval modal, notes) | Tested | State-aware buttons, confirmation dialogs, approval resolution modal |
| **6. Seed Data** | Reproducible seed script (`>= 30` requests, all statuses/reasons, notes) | Tested | 32 realistic requests seeded across all 5 reasons and 5 statuses |
| **7. Testing & QA** | Vitest unit & real-PostgreSQL integration tests | Tested | 39/39 passing tests (12 unit + 27 DB integration) covering lifecycle, duplicates, locking, removal, triggers, and foreign keys |
| **7. Testing & QA** | Playwright E2E tests (including 375px viewport) | Tested | 14/14 passing tests covering desktop & 375px mobile user workflows A-E |
| **8. Verification** | Production build (`npm run build`), full test run, README sync | Tested | Next.js production bundle compiled cleanly in 1.3s with zero errors |
