import { describe, expect, it } from "vitest";
import {
  assertEditable,
  assertRemovable,
  assertValidTransition,
  getLegalActions,
  validateApprovalResolution,
} from "@/lib/domain/return-rules";
import { BadRequestError, ConflictError } from "@/lib/errors/app-error";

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
});
