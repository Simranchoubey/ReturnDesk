import { describe, expect, it } from "vitest";
import { SEED_REQUESTS } from "../../../../prisma/seed";

describe("ReturnDesk Seed Data Validation", () => {
  it("contains exactly 33 sample requests", () => {
    expect(SEED_REQUESTS.length).toBe(33);
  });

  it("covers all 5 statuses", () => {
    const statuses = new Set(SEED_REQUESTS.map((r) => r.status));
    expect(statuses).toEqual(
      new Set(["OPEN", "IN_REVIEW", "APPROVED", "REJECTED", "COMPLETED"])
    );
  });

  it("covers all 5 return reasons", () => {
    const reasons = new Set(SEED_REQUESTS.map((r) => r.reason));
    expect(reasons).toEqual(
      new Set([
        "DAMAGED",
        "WRONG_ITEM",
        "SIZE_ISSUE",
        "NOT_AS_DESCRIBED",
        "CHANGED_MIND",
      ])
    );
  });

  it("has completely unique (orderId, itemId) combinations", () => {
    const pairs = SEED_REQUESTS.map((r) => `${r.orderId}:${r.itemId}`);
    const uniquePairs = new Set(pairs);
    expect(uniquePairs.size).toBe(SEED_REQUESTS.length);
  });

  it("strictly adheres to resolution and refund business rules", () => {
    for (const r of SEED_REQUESTS) {
      if (
        r.status === "OPEN" ||
        r.status === "IN_REVIEW" ||
        r.status === "REJECTED"
      ) {
        expect(r.resolution).toBeUndefined();
        expect(r.refundAmount).toBeUndefined();
      } else if (r.status === "APPROVED" || r.status === "COMPLETED") {
        expect(["REFUND", "REPLACEMENT", "STORE_CREDIT"]).toContain(
          r.resolution
        );
        if (r.resolution === "REFUND") {
          expect(r.refundAmount).toBeDefined();
          expect(Number(r.refundAmount)).toBeGreaterThan(0);
        } else {
          expect(r.refundAmount).toBeUndefined();
        }
      }
    }
  });

  it("validates all basic field constraints and note structures", () => {
    for (const r of SEED_REQUESTS) {
      expect(r.customerName.trim().length).toBeGreaterThan(0);
      expect(r.customerEmail.trim().length).toBeGreaterThan(0);
      expect(r.customerPhone.trim().length).toBeGreaterThan(0);
      expect(r.orderId.trim().length).toBeGreaterThan(0);
      expect(r.itemId.trim().length).toBeGreaterThan(0);
      expect(r.itemName.trim().length).toBeGreaterThan(0);
      expect(r.quantity).toBeGreaterThan(0);
      expect(r.hoursAgo).toBeGreaterThanOrEqual(0);

      if (r.notes && r.notes.length > 0) {
        for (const note of r.notes) {
          expect(note.content.trim().length).toBeGreaterThan(0);
          expect(note.minutesAfterCreate).toBeGreaterThan(0);
        }
      }
    }
  });

  it("has notes distributed across multiple requests and statuses", () => {
    const requestsWithNotes = SEED_REQUESTS.filter(
      (r) => r.notes && r.notes.length > 0
    );
    expect(requestsWithNotes.length).toBeGreaterThan(10);

    const statusesWithNotes = new Set(
      requestsWithNotes.map((r) => r.status)
    );
    expect(statusesWithNotes.size).toBeGreaterThanOrEqual(4);
  });
});
