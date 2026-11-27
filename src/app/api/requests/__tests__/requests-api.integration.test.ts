import { beforeAll, beforeEach, afterAll, describe, expect, it } from "vitest";

// Point Prisma to the dedicated test database before importing app modules
const testDbUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://simran@localhost:5432/returndesk_test?schema=public";
process.env.DATABASE_URL = testDbUrl;

import { prisma } from "@/lib/db/prisma";
import { GET as listRequestsHandler, POST as createRequestHandler } from "@/app/api/requests/route";
import { GET as statsHandler } from "@/app/api/requests/stats/route";
import {
  DELETE as deleteRequestHandler,
  GET as getRequestHandler,
  PATCH as updateRequestHandler,
} from "@/app/api/requests/[id]/route";
import { PATCH as transitionStatusHandler } from "@/app/api/requests/[id]/status/route";
import { POST as createNoteHandler } from "@/app/api/requests/[id]/notes/route";

function jsonRequest(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function makePayload(overrides: Record<string, unknown> = {}) {
  return {
    customerName: "Aarav Mehta",
    customerEmail: "aarav@example.com",
    customerPhone: "+1-555-0101",
    orderId: "ORD-1001",
    itemId: "SKU-100",
    itemName: "Ergonomic Footrest",
    quantity: 1,
    reason: "DAMAGED",
    ...overrides,
  };
}

async function createSampleRequest(overrides: Record<string, unknown> = {}) {
  const res = await createRequestHandler(
    jsonRequest("http://localhost/api/requests", "POST", makePayload(overrides))
  );
  const body = await res.json();
  return { status: res.status, body };
}

async function moveStatus(
  id: string,
  payload: Record<string, unknown>
) {
  const res = await transitionStatusHandler(
    jsonRequest(`http://localhost/api/requests/${id}/status`, "PATCH", payload),
    { params: Promise.resolve({ id }) }
  );
  const body = await res.json();
  return { status: res.status, body };
}

describe("ReturnDesk API & PostgreSQL Integration Tests", () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE "notes", "return_requests" RESTART IDENTITY CASCADE;`
    );
    await prisma.$executeRawUnsafe(
      `ALTER SEQUENCE "return_request_ref_seq" RESTART WITH 1;`
    );
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe("Creation & Auto-generated Reference", () => {
    it("creates a request with server-generated reference RD-00001", async () => {
      const { status, body } = await createSampleRequest();
      expect(status).toBe(201);
      expect(body.success).toBe(true);
      expect(body.data.reference).toBe("RD-00001");
      expect(body.data.status).toBe("OPEN");
      expect(body.data.resolution).toBeNull();
      expect(body.data.refundAmount).toBeNull();
    });

    it("rejects invalid payloads and malformed JSON with 400", async () => {
      const badJsonRes = await createRequestHandler(
        new Request("http://localhost/api/requests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{broken-json",
        })
      );
      expect(badJsonRes.status).toBe(400);
      expect((await badJsonRes.json()).error.code).toBe("INVALID_JSON");

      const { status, body } = await createSampleRequest({
        quantity: 0,
        customerEmail: "not-an-email",
        customerPhone: "12",
      });
      expect(status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(body.error.details).toHaveProperty("customerPhone");
    });

    it("handles invalid UUIDs and missing requests appropriately", async () => {
      const invalidIdRes = await getRequestHandler(
        jsonRequest("http://localhost/api/requests/not-a-uuid", "GET"),
        { params: Promise.resolve({ id: "not-a-uuid" }) }
      );
      expect(invalidIdRes.status).toBe(400);
      expect((await invalidIdRes.json()).error.code).toBe("INVALID_ID");

      const notFoundRes = await getRequestHandler(
        jsonRequest(
          "http://localhost/api/requests/00000000-0000-0000-0000-000000000000",
          "GET"
        ),
        {
          params: Promise.resolve({
            id: "00000000-0000-0000-0000-000000000000",
          }),
        }
      );
      expect(notFoundRes.status).toBe(404);
      expect((await notFoundRes.json()).error.code).toBe("REQUEST_NOT_FOUND");
    });
  });

  describe("BR-01: Lifecycle Transitions", () => {
    it("allows OPEN -> IN_REVIEW -> APPROVED -> COMPLETED", async () => {
      const created = await createSampleRequest();
      const id = created.body.data.id;

      const r1 = await moveStatus(id, { status: "IN_REVIEW" });
      expect(r1.status).toBe(200);
      expect(r1.body.data.status).toBe("IN_REVIEW");

      const r2 = await moveStatus(id, {
        status: "APPROVED",
        resolution: "REFUND",
        refundAmount: 55.5,
      });
      expect(r2.status).toBe(200);
      expect(r2.body.data.status).toBe("APPROVED");
      expect(r2.body.data.resolution).toBe("REFUND");
      expect(r2.body.data.refundAmount).toBe(55.5);

      const r3 = await moveStatus(id, { status: "COMPLETED" });
      expect(r3.status).toBe(200);
      expect(r3.body.data.status).toBe("COMPLETED");

      // Terminal COMPLETED cannot move anywhere
      const r4 = await moveStatus(id, { status: "IN_REVIEW" });
      expect(r4.status).toBe(409);
      expect(r4.body.error.code).toBe("INVALID_STATUS_TRANSITION");
    });

    it("allows IN_REVIEW -> REJECTED and blocks all transitions out of REJECTED", async () => {
      const created = await createSampleRequest();
      const id = created.body.data.id;

      await moveStatus(id, { status: "IN_REVIEW" });
      const rejected = await moveStatus(id, { status: "REJECTED" });
      expect(rejected.status).toBe(200);
      expect(rejected.body.data.status).toBe("REJECTED");

      for (const next of ["OPEN", "IN_REVIEW", "APPROVED", "COMPLETED"]) {
        const res = await moveStatus(id, { status: next });
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("INVALID_STATUS_TRANSITION");
      }
    });

    it("rejects OPEN -> COMPLETED directly", async () => {
      const created = await createSampleRequest();
      const res = await moveStatus(created.body.data.id, {
        status: "COMPLETED",
      });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("INVALID_STATUS_TRANSITION");
    });
  });

  describe("BR-02: Approval Resolution & Refund Validation", () => {
    it("enforces resolution and refundAmount rules on approval", async () => {
      const created = await createSampleRequest();
      const id = created.body.data.id;
      await moveStatus(id, { status: "IN_REVIEW" });

      // Missing resolution
      const missingRes = await moveStatus(id, { status: "APPROVED" });
      expect(missingRes.status).toBe(400);
      expect(missingRes.body.error.code).toBe("RESOLUTION_REQUIRED");

      // Refund without amount
      const refundNoAmt = await moveStatus(id, {
        status: "APPROVED",
        resolution: "REFUND",
      });
      expect(refundNoAmt.status).toBe(400);
      expect(refundNoAmt.body.error.code).toBe("REFUND_AMOUNT_REQUIRED");

      // Refund with zero
      const refundZero = await moveStatus(id, {
        status: "APPROVED",
        resolution: "REFUND",
        refundAmount: 0,
      });
      expect(refundZero.status).toBe(400);
      expect(refundZero.body.error.code).toBe("INVALID_REFUND_AMOUNT");

      // Replacement with refund amount fails
      const replacementWithAmt = await moveStatus(id, {
        status: "APPROVED",
        resolution: "REPLACEMENT",
        refundAmount: 20,
      });
      expect(replacementWithAmt.status).toBe(400);
      expect(replacementWithAmt.body.error.code).toBe("REFUND_AMOUNT_NOT_ALLOWED");

      // Store credit with refund amount fails
      const creditWithAmt = await moveStatus(id, {
        status: "APPROVED",
        resolution: "STORE_CREDIT",
        refundAmount: 15,
      });
      expect(creditWithAmt.status).toBe(400);
      expect(creditWithAmt.body.error.code).toBe("REFUND_AMOUNT_NOT_ALLOWED");

      // Store credit with null refund succeeds
      const validCredit = await moveStatus(id, {
        status: "APPROVED",
        resolution: "STORE_CREDIT",
        refundAmount: null,
      });
      expect(validCredit.status).toBe(200);
      expect(validCredit.body.data.resolution).toBe("STORE_CREDIT");
      expect(validCredit.body.data.refundAmount).toBeNull();
    });
  });

  describe("BR-03: One Live Request Per Order-Item + Concurrency", () => {
    it("rejects duplicate live requests across OPEN, IN_REVIEW, APPROVED", async () => {
      const first = await createSampleRequest({
        orderId: "ORD-500",
        itemId: "SKU-500",
      });
      expect(first.status).toBe(201);

      const dupOpen = await createSampleRequest({
        orderId: "ORD-500",
        itemId: "SKU-500",
      });
      expect(dupOpen.status).toBe(409);
      expect(dupOpen.body.error.code).toBe("DUPLICATE_LIVE_REQUEST");

      await moveStatus(first.body.data.id, { status: "IN_REVIEW" });
      const dupReview = await createSampleRequest({
        orderId: "ORD-500",
        itemId: "SKU-500",
      });
      expect(dupReview.status).toBe(409);

      await moveStatus(first.body.data.id, {
        status: "APPROVED",
        resolution: "REPLACEMENT",
      });
      const dupApproved = await createSampleRequest({
        orderId: "ORD-500",
        itemId: "SKU-500",
      });
      expect(dupApproved.status).toBe(409);

      // Different item on same order is allowed
      const diffItem = await createSampleRequest({
        orderId: "ORD-500",
        itemId: "SKU-501",
      });
      expect(diffItem.status).toBe(201);
    });

    it("allows a new request after earlier one is REJECTED or COMPLETED", async () => {
      const req1 = await createSampleRequest({
        orderId: "ORD-600",
        itemId: "SKU-600",
      });
      await moveStatus(req1.body.data.id, { status: "IN_REVIEW" });
      await moveStatus(req1.body.data.id, { status: "REJECTED" });

      const req2 = await createSampleRequest({
        orderId: "ORD-600",
        itemId: "SKU-600",
      });
      expect(req2.status).toBe(201);

      await moveStatus(req2.body.data.id, { status: "IN_REVIEW" });
      await moveStatus(req2.body.data.id, {
        status: "APPROVED",
        resolution: "REFUND",
        refundAmount: 29.99,
      });
      await moveStatus(req2.body.data.id, { status: "COMPLETED" });

      const req3 = await createSampleRequest({
        orderId: "ORD-600",
        itemId: "SKU-600",
      });
      expect(req3.status).toBe(201);
    });

    it("prevents concurrent duplicate requests via PostgreSQL partial unique index", async () => {
      const [resA, resB] = await Promise.all([
        createSampleRequest({ orderId: "ORD-RACE", itemId: "SKU-RACE" }),
        createSampleRequest({ orderId: "ORD-RACE", itemId: "SKU-RACE" }),
      ]);

      const statuses = [resA.status, resB.status].sort();
      expect(statuses).toEqual([201, 409]);

      const conflictRes = resA.status === 409 ? resA : resB;
      expect(conflictRes.body.error.code).toBe("DUPLICATE_LIVE_REQUEST");
    });
  });

  describe("BR-04: Locked Once Decided", () => {
    it("allows editing OPEN and IN_REVIEW, locks APPROVED, REJECTED, COMPLETED, and keeps notes open", async () => {
      const created = await createSampleRequest();
      const id = created.body.data.id;

      // Edit while OPEN
      const editOpen = await updateRequestHandler(
        jsonRequest(`http://localhost/api/requests/${id}`, "PATCH", {
          quantity: 3,
        }),
        { params: Promise.resolve({ id }) }
      );
      expect(editOpen.status).toBe(200);
      expect((await editOpen.json()).data.quantity).toBe(3);

      // Edit while IN_REVIEW
      await moveStatus(id, { status: "IN_REVIEW" });
      const editReview = await updateRequestHandler(
        jsonRequest(`http://localhost/api/requests/${id}`, "PATCH", {
          customerName: "Aarav M.",
        }),
        { params: Promise.resolve({ id }) }
      );
      expect(editReview.status).toBe(200);
      expect((await editReview.json()).data.customerName).toBe("Aarav M.");

      // Approve -> Locked
      await moveStatus(id, {
        status: "APPROVED",
        resolution: "REPLACEMENT",
      });

      const editApproved = await updateRequestHandler(
        jsonRequest(`http://localhost/api/requests/${id}`, "PATCH", {
          quantity: 5,
        }),
        { params: Promise.resolve({ id }) }
      );
      expect(editApproved.status).toBe(409);
      expect((await editApproved.json()).error.code).toBe("REQUEST_ALREADY_DECIDED");

      // Notes can still be added on APPROVED
      const noteApproved = await createNoteHandler(
        jsonRequest(`http://localhost/api/requests/${id}/notes`, "POST", {
          content: "Replacement shipped.",
        }),
        { params: Promise.resolve({ id }) }
      );
      expect(noteApproved.status).toBe(201);

      // Complete -> Locked
      await moveStatus(id, { status: "COMPLETED" });
      const editCompleted = await updateRequestHandler(
        jsonRequest(`http://localhost/api/requests/${id}`, "PATCH", {
          itemName: "Changed",
        }),
        { params: Promise.resolve({ id }) }
      );
      expect(editCompleted.status).toBe(409);
      expect((await editCompleted.json()).error.code).toBe("REQUEST_ALREADY_DECIDED");

      // Notes still allowed on COMPLETED
      const noteCompleted = await createNoteHandler(
        jsonRequest(`http://localhost/api/requests/${id}/notes`, "POST", {
          content: "Delivered to customer.",
        }),
        { params: Promise.resolve({ id }) }
      );
      expect(noteCompleted.status).toBe(201);

      // Separate REJECTED request -> Locked
      const rejReq = await createSampleRequest({
        orderId: "ORD-REJ-LOCK",
        itemId: "SKU-REJ-LOCK",
      });
      const rejId = rejReq.body.data.id;
      await moveStatus(rejId, { status: "IN_REVIEW" });
      await moveStatus(rejId, { status: "REJECTED" });

      const editRejected = await updateRequestHandler(
        jsonRequest(`http://localhost/api/requests/${rejId}`, "PATCH", {
          quantity: 2,
        }),
        { params: Promise.resolve({ id: rejId }) }
      );
      expect(editRejected.status).toBe(409);
      expect((await editRejected.json()).error.code).toBe("REQUEST_ALREADY_DECIDED");
    });

    it("safely ignores protected fields (reference, status, id, createdAt) in PATCH and rejects empty update payload", async () => {
      const created = await createSampleRequest();
      const id = created.body.data.id;
      const originalRef = created.body.data.reference;

      // Empty payload
      const emptyUpdate = await updateRequestHandler(
        jsonRequest(`http://localhost/api/requests/${id}`, "PATCH", {}),
        { params: Promise.resolve({ id }) }
      );
      expect(emptyUpdate.status).toBe(400);
      expect((await emptyUpdate.json()).error.code).toBe("VALIDATION_ERROR");

      // Attempting to overwrite protected fields
      const updateWithProtected = await updateRequestHandler(
        jsonRequest(`http://localhost/api/requests/${id}`, "PATCH", {
          customerName: "Updated Name",
          reference: "RD-99999",
          status: "COMPLETED",
          id: "00000000-0000-0000-0000-000000000000",
          createdAt: "2020-01-01T00:00:00.000Z",
        }),
        { params: Promise.resolve({ id }) }
      );
      expect(updateWithProtected.status).toBe(200);
      const updatedBody = (await updateWithProtected.json()).data;
      expect(updatedBody.customerName).toBe("Updated Name");
      expect(updatedBody.reference).toBe(originalRef);
      expect(updatedBody.status).toBe("OPEN");
      expect(updatedBody.id).toBe(id);
    });
  });

  describe("BR-05: Soft Deletion", () => {
    it("allows removing OPEN and REJECTED, blocks IN_REVIEW/APPROVED/COMPLETED, and keeps rows in PostgreSQL", async () => {
      const openReq = await createSampleRequest({
        orderId: "ORD-DEL-1",
        itemId: "SKU-1",
      });
      const openId = openReq.body.data.id;

      const delOpen = await deleteRequestHandler(
        jsonRequest(`http://localhost/api/requests/${openId}`, "DELETE"),
        { params: Promise.resolve({ id: openId }) }
      );
      expect(delOpen.status).toBe(200);

      // Hidden from detail & list
      const getRemoved = await getRequestHandler(
        jsonRequest(`http://localhost/api/requests/${openId}`, "GET"),
        { params: Promise.resolve({ id: openId }) }
      );
      expect(getRemoved.status).toBe(404);

      const listRes = await listRequestsHandler(
        new Request("http://localhost/api/requests")
      );
      const listBody = await listRes.json();
      expect(listBody.data.items).toHaveLength(0);

      // Still persisted in PostgreSQL
      const dbRow = await prisma.returnRequest.findUnique({
        where: { id: openId },
      });
      expect(dbRow).not.toBeNull();
      expect(dbRow?.removedAt).not.toBeNull();

      // New request for same order-item is allowed after OPEN removal
      const reRaised = await createSampleRequest({
        orderId: "ORD-DEL-1",
        itemId: "SKU-1",
      });
      expect(reRaised.status).toBe(201);

      // IN_REVIEW cannot be removed
      await moveStatus(reRaised.body.data.id, { status: "IN_REVIEW" });
      const delReview = await deleteRequestHandler(
        jsonRequest(
          `http://localhost/api/requests/${reRaised.body.data.id}`,
          "DELETE"
        ),
        { params: Promise.resolve({ id: reRaised.body.data.id }) }
      );
      expect(delReview.status).toBe(409);
      expect((await delReview.json()).error.code).toBe("REMOVAL_NOT_ALLOWED");

      // APPROVED and COMPLETED cannot be removed
      await moveStatus(reRaised.body.data.id, {
        status: "APPROVED",
        resolution: "STORE_CREDIT",
      });
      const delApproved = await deleteRequestHandler(
        jsonRequest(
          `http://localhost/api/requests/${reRaised.body.data.id}`,
          "DELETE"
        ),
        { params: Promise.resolve({ id: reRaised.body.data.id }) }
      );
      expect(delApproved.status).toBe(409);

      await moveStatus(reRaised.body.data.id, { status: "COMPLETED" });
      const delCompleted = await deleteRequestHandler(
        jsonRequest(
          `http://localhost/api/requests/${reRaised.body.data.id}`,
          "DELETE"
        ),
        { params: Promise.resolve({ id: reRaised.body.data.id }) }
      );
      expect(delCompleted.status).toBe(409);

      // REJECTED can be removed
      const rejReq = await createSampleRequest({
        orderId: "ORD-DEL-2",
        itemId: "SKU-2",
      });
      await moveStatus(rejReq.body.data.id, { status: "IN_REVIEW" });
      await moveStatus(rejReq.body.data.id, { status: "REJECTED" });
      const delRejected = await deleteRequestHandler(
        jsonRequest(
          `http://localhost/api/requests/${rejReq.body.data.id}`,
          "DELETE"
        ),
        { params: Promise.resolve({ id: rejReq.body.data.id }) }
      );
      expect(delRejected.status).toBe(200);
    });
  });

  describe("BR-06: Chronological Immutable Notes", () => {
    it("creates multiple notes and returns them in chronological order", async () => {
      const created = await createSampleRequest();
      const id = created.body.data.id;

      await createNoteHandler(
        jsonRequest(`http://localhost/api/requests/${id}/notes`, "POST", {
          content: "First note",
        }),
        { params: Promise.resolve({ id }) }
      );
      await createNoteHandler(
        jsonRequest(`http://localhost/api/requests/${id}/notes`, "POST", {
          content: "Second note",
        }),
        { params: Promise.resolve({ id }) }
      );

      const detailRes = await getRequestHandler(
        jsonRequest(`http://localhost/api/requests/${id}`, "GET"),
        { params: Promise.resolve({ id }) }
      );
      const detail = await detailRes.json();
      expect(detail.data.notes).toHaveLength(2);
      expect(detail.data.notes[0].content).toBe("First note");
      expect(detail.data.notes[1].content).toBe("Second note");
      expect(
        new Date(detail.data.notes[0].createdAt).getTime()
      ).toBeLessThanOrEqual(new Date(detail.data.notes[1].createdAt).getTime());
    });

    it("database trigger blocks direct UPDATE or DELETE operations on notes", async () => {
      const created = await createSampleRequest();
      const id = created.body.data.id;

      const noteRes = await createNoteHandler(
        jsonRequest(`http://localhost/api/requests/${id}/notes`, "POST", {
          content: "Immutable note test",
        }),
        { params: Promise.resolve({ id }) }
      );
      const noteId = (await noteRes.json()).data.id;

      // Attempting direct SQL UPDATE must be blocked by PostgreSQL trigger
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE "notes" SET "content" = 'Tampered' WHERE "id" = '${noteId}'::uuid;`
        )
      ).rejects.toThrow(/Notes are append-only/);

      // Attempting direct SQL DELETE must be blocked by PostgreSQL trigger
      await expect(
        prisma.$executeRawUnsafe(
          `DELETE FROM "notes" WHERE "id" = '${noteId}'::uuid;`
        )
      ).rejects.toThrow(/Notes are append-only/);
    });
  });

  describe("Server-Side Search, Filtering, Sorting, Pagination & Stats", () => {
    it("searches, filters, sorts, paginates, and computes dashboard stats accurately", async () => {
      const r1 = await createSampleRequest({
        customerName: "Alice Johnson",
        customerEmail: "alice@store.com",
        orderId: "ORD-A10",
        itemId: "SKU-1",
        reason: "DAMAGED",
      });
      const r2 = await createSampleRequest({
        customerName: "Bob Carter",
        customerEmail: "bob@store.com",
        orderId: "ORD-B20",
        itemId: "SKU-2",
        reason: "WRONG_ITEM",
      });
      const r3 = await createSampleRequest({
        customerName: "Charlie Alicea",
        customerEmail: "charlie@store.com",
        orderId: "ORD-C30",
        itemId: "SKU-3",
        reason: "DAMAGED",
      });

      await moveStatus(r2.body.data.id, { status: "IN_REVIEW" });
      await moveStatus(r3.body.data.id, { status: "IN_REVIEW" });
      await moveStatus(r3.body.data.id, {
        status: "APPROVED",
        resolution: "REFUND",
        refundAmount: 19.99,
      });

      // Search by customer name
      const searchAlice = await listRequestsHandler(
        new Request("http://localhost/api/requests?search=alice")
      );
      const searchAliceBody = await searchAlice.json();
      expect(searchAliceBody.data.pagination.total).toBe(2);

      // Search by order ID
      const searchOrd = await listRequestsHandler(
        new Request("http://localhost/api/requests?search=ORD-B20")
      );
      expect((await searchOrd.json()).data.items[0].reference).toBe("RD-00002");

      // Search by reference
      const searchRef = await listRequestsHandler(
        new Request("http://localhost/api/requests?search=RD-00003")
      );
      expect((await searchRef.json()).data.items[0].customerName).toBe(
        "Charlie Alicea"
      );

      // Combined filter: reason=DAMAGED + status=APPROVED
      const combined = await listRequestsHandler(
        new Request(
          "http://localhost/api/requests?reason=DAMAGED&status=APPROVED"
        )
      );
      const combinedBody = await combined.json();
      expect(combinedBody.data.pagination.total).toBe(1);
      expect(combinedBody.data.items[0].id).toBe(r3.body.data.id);

      // Sorting by reference ASC & pagination
      const page1 = await listRequestsHandler(
        new Request(
          "http://localhost/api/requests?sortBy=reference&sortOrder=asc&page=1&limit=2"
        )
      );
      const p1Body = await page1.json();
      expect(p1Body.data.items.map((x: { reference: string }) => x.reference)).toEqual([
        "RD-00001",
        "RD-00002",
      ]);
      expect(p1Body.data.pagination.totalPages).toBe(2);
      expect(p1Body.data.pagination.hasNextPage).toBe(true);

      const page2 = await listRequestsHandler(
        new Request(
          "http://localhost/api/requests?sortBy=reference&sortOrder=asc&page=2&limit=2"
        )
      );
      const p2Body = await page2.json();
      expect(p2Body.data.items.map((x: { reference: string }) => x.reference)).toEqual([
        "RD-00003",
      ]);
      expect(p2Body.data.pagination.hasNextPage).toBe(false);

      // Invalid sort field returns 400
      const invalidSort = await listRequestsHandler(
        new Request("http://localhost/api/requests?sortBy=password")
      );
      expect(invalidSort.status).toBe(400);

      // Empty result set
      const emptyRes = await listRequestsHandler(
        new Request("http://localhost/api/requests?search=NONEXISTENT_XYZ")
      );
      const emptyBody = await emptyRes.json();
      expect(emptyRes.status).toBe(200);
      expect(emptyBody.data.items).toEqual([]);
      expect(emptyBody.data.pagination.total).toBe(0);

      // Stats endpoint accuracy
      const statsRes = await statsHandler();
      const statsBody = await statsRes.json();
      expect(statsBody.data.counts).toEqual({
        total: 3,
        OPEN: 1,
        IN_REVIEW: 1,
        APPROVED: 1,
        REJECTED: 0,
        COMPLETED: 0,
      });
      expect(statsBody.data.recentRequests).toHaveLength(3);
      expect(r1.body.data.id).toBeTruthy();
    });
  });
});
