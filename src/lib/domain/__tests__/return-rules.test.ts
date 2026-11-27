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
        expect(() => assertValidTransition(from, to)).toThrowError(
          ConflictError
        );
      }
    });
  });

  describe("BR-02: Approval resolution validation", () => {
    it("requires resolution when targetStatus is APPROVED", () => {
      expect(() =>
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: null,
          refundAmount: null,
        })
      ).toThrowError(BadRequestError);
    });

    it("requires positive refundAmount when resolution is REFUND", () => {
      expect(() =>
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REFUND",
          refundAmount: null,
        })
      ).toThrowError(BadRequestError);

      expect(() =>
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REFUND",
          refundAmount: 0,
        })
      ).toThrowError(BadRequestError);

      expect(() =>
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REFUND",
          refundAmount: -12.5,
        })
      ).toThrowError(BadRequestError);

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
      expect(() =>
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "REPLACEMENT",
          refundAmount: 10,
        })
      ).toThrowError(BadRequestError);

      expect(() =>
        validateApprovalResolution({
          targetStatus: "APPROVED",
          resolution: "STORE_CREDIT",
          refundAmount: 0,
        })
      ).toThrowError(BadRequestError);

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
      expect(() => assertEditable("APPROVED")).toThrowError(ConflictError);
      expect(() => assertEditable("REJECTED")).toThrowError(ConflictError);
      expect(() => assertEditable("COMPLETED")).toThrowError(ConflictError);
    });

    it("allows removing only in OPEN and REJECTED", () => {
      expect(() => assertRemovable("OPEN")).not.toThrow();
      expect(() => assertRemovable("REJECTED")).not.toThrow();
      expect(() => assertRemovable("IN_REVIEW")).toThrowError(ConflictError);
      expect(() => assertRemovable("APPROVED")).toThrowError(ConflictError);
      expect(() => assertRemovable("COMPLETED")).toThrowError(ConflictError);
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
