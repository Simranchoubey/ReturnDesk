# ReturnDesk — Implementation Plan

Status tracking legend: `Not started` | `In progress` | `Implemented` | `Tested`

| Phase | Feature / Work Item | Status | Notes |
| --- | --- | --- | --- |
| **1. Documentation** | Product requirements (`docs/REQUIREMENTS.md`) | Implemented | Completed before implementation |
| **1. Documentation** | System design & Mermaid diagrams (`docs/DESIGN.md`) | Implemented | Architecture, lifecycle, create & approval flows |
| **1. Documentation** | Database schema & ER diagram (`docs/DATABASE.md`) | Implemented | Includes check constraints & partial unique index |
| **1. Documentation** | REST API spec (`docs/API.md`) | Implemented | Request/response shapes & error codes |
| **1. Documentation** | Business rules spec (`docs/BUSINESS_RULES.md`) | Implemented | BR-01 through BR-06 |
| **1. Documentation** | Test plan (`docs/TEST_PLAN.md`) | Implemented | Unit, integration, concurrency & E2E matrix |
| **2. Project Setup** | Initialize Next.js App Router + TypeScript + Tailwind | Not started | Clean `create-next-app` setup |
| **2. Project Setup** | Environment validation & `.env.example` | Not started | — |
| **3. Database** | Install/configure PostgreSQL & Prisma ORM | Not started | — |
| **3. Database** | Create Prisma schema + SQL constraints & partial unique index | Not started | `return_requests`, `notes`, `return_request_ref_seq` |
| **4. Domain & API** | Centralized errors, Zod schemas, domain rules (`BR-01`–`BR-06`) | Not started | — |
| **4. Domain & API** | `POST /api/requests` & `GET /api/requests` (search/filter/sort/page) | Not started | — |
| **4. Domain & API** | `GET /api/requests/stats` & `GET /api/health` | Not started | — |
| **4. Domain & API** | `GET / PATCH / DELETE /api/requests/[id]` | Not started | — |
| **4. Domain & API** | `PATCH /api/requests/[id]/status` & `POST /api/requests/[id]/notes` | Not started | — |
| **5. Frontend UI** | Responsive app shell & navigation (down to 375px) | Not started | — |
| **5. Frontend UI** | Dashboard screen (live DB metrics & recent requests) | Not started | — |
| **5. Frontend UI** | Requests listing (debounced search, filters, sorting, paging, states) | Not started | — |
| **5. Frontend UI** | Create request form | Not started | — |
| **5. Frontend UI** | Request detail screen (edit, lifecycle actions, approval modal, notes) | Not started | — |
| **6. Seed Data** | Reproducible seed script (`>= 30` requests, all statuses/reasons, notes) | Not started | — |
| **7. Testing & QA** | Vitest unit & real-PostgreSQL integration tests | Not started | — |
| **7. Testing & QA** | Playwright E2E tests (including 375px viewport) | Not started | — |
| **8. Verification** | Production build (`npm run build`), full test run, README sync | Not started | — |
