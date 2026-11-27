import { describe, expect, it } from "vitest";
import {
  assertEditable,
  assertRemovable,
  assertValidTransition,
  getLegalActions,
  validateApprovalResolution,
} from "@/lib/domain/return-rules";
import { BadRequestError, ConflictError } from "@/lib/errors/app-error";
import {
  createNoteSchema,
  createRequestSchema,
  listRequestsQuerySchema,
  updateRequestSchema,
} from "@/lib/validation/request-schemas";

describe("return-rules domain logic", () => {
  describe("BR-01: Status lifecycle transitions", () => {
    it("allows legal forward transitions", () => {
      expect(() => assertValidTransition("OPEN", "IN_REVIEW")).not.toThrow();
      expect(() =>
        assertValidTransition("IN_REVIEW", "APPROVED")
      ).not.toThrow();
      expect(() =>
        assertValidTransition("IN_REVIEW", "REJECTED")
      ).not.toThrow();
      expect(() =>
        assertValidTransition("APPROVED", "COMPLETED")
      ).not.toThrow();
    });

    it("rejects illegal transitions and terminal exits", () => {
      const illegalPairs = [
        ["OPEN", "OPEN"],
        ["OPEN", "APPROVED"],
        ["OPEN", "REJECTED"],
        ["OPEN", "COMPLETED"],
        ["IN_REVIEW", "OPEN"],
        ["IN_REVIEW", "COMPLETED"],
        ["APPROVED", "OPEN"],
        ["APPROVED", "IN_REVIEW"],
        ["APPROVED", "REJECTED"],
        ["REJECTED", "OPEN"],
        ["REJECTED", "IN_REVIEW"],
        ["REJECTED", "APPROVED"],
        ["REJECTED", "COMPLETED"],
        ["COMPLETED", "OPEN"],
        ["COMPLETED", "IN_REVIEW"],
        ["COMPLETED", "APPROVED"],
        ["COMPLETED", "REJECTED"],
      ] as const;

      for (const [from, to] of illegalPairs) {
        try {
          assertValidTransition(from, to);
          expect.unreachable("Should have thrown ConflictError");
        } catch (err) {
          expect(err).toBeInstanceOf(ConflictError);
          expect((err as ConflictError).code).toBe("INVALID_STATUS_TRANSITION");
        }
      }
    });
  });

  describe("BR-02: Approval resolution validation", () => {
    it("requires resolution when targetStatus is APPROVED", () => {
      try {
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: null,
          refundAmount: null,
        });
        expect.unreachable("Should have thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(BadRequestError);
        expect((err as BadRequestError).code).toBe("RESOLUTION_REQUIRED");
      }
    });

    it("requires positive refundAmount when resolution is REFUND", () => {
      try {
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REFUND",
          refundAmount: null,
        });
        expect.unreachable("Should have thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(BadRequestError);
        expect((err as BadRequestError).code).toBe("REFUND_AMOUNT_REQUIRED");
      }

      try {
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REFUND",
          refundAmount: 0,
        });
        expect.unreachable("Should have thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(BadRequestError);
        expect((err as BadRequestError).code).toBe("INVALID_REFUND_AMOUNT");
      }

      try {
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REFUND",
          refundAmount: -12.5,
        });
        expect.unreachable("Should have thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(BadRequestError);
        expect((err as BadRequestError).code).toBe("INVALID_REFUND_AMOUNT");
      }

      expect(
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REFUND",
          refundAmount: 42.995,
        })
      ).toEqual({
        resolution: "REFUND",
        refundAmount: 43,
      });
    });

    it("requires null refundAmount for REPLACEMENT and STORE_CREDIT", () => {
      try {
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REPLACEMENT",
          refundAmount: 10,
        });
        expect.unreachable("Should have thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(BadRequestError);
        expect((err as BadRequestError).code).toBe("REFUND_AMOUNT_NOT_ALLOWED");
      }

      try {
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "STORE_CREDIT",
          refundAmount: 0,
        });
        expect.unreachable("Should have thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(BadRequestError);
        expect((err as BadRequestError).code).toBe("REFUND_AMOUNT_NOT_ALLOWED");
      }

      expect(
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REPLACEMENT",
          refundAmount: null,
        })
      ).toEqual({
        resolution: "REPLACEMENT",
        refundAmount: null,
      });

      expect(
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "STORE_CREDIT",
        })
      ).toEqual({
        resolution: "STORE_CREDIT",
        refundAmount: null,
      });
    });
  });

  describe("BR-04 & BR-05: Editability, removability & legal actions", () => {
    it("allows editing only in OPEN and IN_REVIEW", () => {
      expect(() => assertEditable("OPEN")).not.toThrow();
      expect(() => assertEditable("IN_REVIEW")).not.toThrow();

      for (const locked of ["APPROVED", "REJECTED", "COMPLETED"] as const) {
        try {
          assertEditable(locked);
          expect.unreachable("Should have thrown");
        } catch (err) {
          expect(err).toBeInstanceOf(ConflictError);
          expect((err as ConflictError).code).toBe("REQUEST_ALREADY_DECIDED");
        }
      }
    });

    it("allows removing only in OPEN and REJECTED", () => {
      expect(() => assertRemovable("OPEN")).not.toThrow();
      expect(() => assertRemovable("REJECTED")).not.toThrow();

      for (const nonRemovable of ["IN_REVIEW", "APPROVED", "COMPLETED"] as const) {
        try {
          assertRemovable(nonRemovable);
          expect.unreachable("Should have thrown");
        } catch (err) {
          expect(err).toBeInstanceOf(ConflictError);
          expect((err as ConflictError).code).toBe("REMOVAL_NOT_ALLOWED");
        }
      }
    });

    it("computes accurate legal UI actions per status", () => {
      expect(getLegalActions("OPEN")).toEqual({
        canStartReview: true,
        canApprove: false,
        canReject: false,
        canComplete: false,
        canEdit: true,
        canRemove: true,
        canAddNote: true,
      });

      expect(getLegalActions("COMPLETED")).toEqual({
        canStartReview: false,
        canApprove: false,
        canReject: false,
        canComplete: false,
        canEdit: false,
        canRemove: false,
        canAddNote: true,
      });
    });
  });

  describe("Input Validation & Zod Schemas", () => {
    it("validates createRequestSchema correctly", () => {
      const validPayload = {
        customerName: "Aarav Mehta",
        customerEmail: "aarav@example.com",
        customerPhone: "+1-555-0142",
        orderId: "ORD-1001",
        itemId: "SKU-100",
        itemName: "Ergonomic Footrest",
        quantity: 2,
        reason: "DAMAGED",
      };
      expect(createRequestSchema.parse(validPayload)).toEqual(validPayload);

      // Empty / whitespace customer name
      expect(() =>
        createRequestSchema.parse({ ...validPayload, customerName: "   " })
      ).toThrow();

      // Invalid email address
      expect(() =>
        createRequestSchema.parse({ ...validPayload, customerEmail: "not-an-email" })
      ).toThrow(/valid email address/);

      // Short / invalid phone
      expect(() =>
        createRequestSchema.parse({ ...validPayload, customerPhone: "123" })
      ).toThrow(/at least 7 characters/);

      // Non-positive quantity
      expect(() =>
        createRequestSchema.parse({ ...validPayload, quantity: 0 })
      ).toThrow(/at least 1/);

      expect(() =>
        createRequestSchema.parse({ ...validPayload, quantity: -5 })
      ).toThrow(/at least 1/);

      expect(() =>
        createRequestSchema.parse({ ...validPayload, quantity: 1.5 })
      ).toThrow(/whole number/);

      // Quantity exceeding max
      expect(() =>
        createRequestSchema.parse({ ...validPayload, quantity: 10001 })
      ).toThrow(/at most 10000/);

      // Invalid reason enum
      expect(() =>
        createRequestSchema.parse({ ...validPayload, reason: "BOGUS_REASON" })
      ).toThrow(/Invalid return reason/);
    });

    it("validates updateRequestSchema and prevents empty payloads", () => {
      // Empty update object is rejected
      expect(() => updateRequestSchema.parse({})).toThrow(
        /Provide at least one editable field to update/
      );

      // Partial valid updates succeed
      expect(updateRequestSchema.parse({ quantity: 5 })).toEqual({ quantity: 5 });
      expect(
        updateRequestSchema.parse({ customerName: "Maya Lin", reason: "WRONG_ITEM" })
      ).toEqual({ customerName: "Maya Lin", reason: "WRONG_ITEM" });
    });

    it("validates createNoteSchema content boundaries", () => {
      // Valid note
      expect(createNoteSchema.parse({ content: "Valid note text" })).toEqual({
        content: "Valid note text",
      });

      // Empty or whitespace-only note
      expect(() => createNoteSchema.parse({ content: "" })).toThrow(
        /Note content is required/
      );
      expect(() => createNoteSchema.parse({ content: "   " })).toThrow(
        /Note content is required/
      );

      // Note exceeding 2000 chars
      expect(() =>
        createNoteSchema.parse({ content: "a".repeat(2001) })
      ).toThrow(/at most 2000 characters/);
    });

    it("validates listRequestsQuerySchema boundaries and sort allowlist", () => {
      // Defaults
      const def = listRequestsQuerySchema.parse({});
      expect(def.page).toBe(1);
      expect(def.limit).toBe(10);
      expect(def.sortBy).toBe("createdAt");
      expect(def.sortOrder).toBe("desc");

      // Valid custom values
      const custom = listRequestsQuerySchema.parse({
        page: "3",
        limit: "25",
        sortBy: "reference",
        sortOrder: "asc",
        status: "OPEN",
        reason: "DAMAGED",
        search: "  Rahul  ",
      });
      expect(custom.page).toBe(3);
      expect(custom.limit).toBe(25);
      expect(custom.sortBy).toBe("reference");
      expect(custom.sortOrder).toBe("asc");
      expect(custom.status).toBe("OPEN");
      expect(custom.reason).toBe("DAMAGED");
      expect(custom.search).toBe("Rahul");

      // Disallowed sort field
      expect(() =>
        listRequestsQuerySchema.parse({ sortBy: "customerName" })
      ).toThrow(/Unsupported sort field/);

      // Disallowed page < 1
      expect(() => listRequestsQuerySchema.parse({ page: 0 })).toThrow(
        /at least 1/
      );

      // Disallowed limit > 100
      expect(() => listRequestsQuerySchema.parse({ limit: 101 })).toThrow(
        /at most 100/
      );
    });
  });
});
