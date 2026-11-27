import { describe, expect, it } from "vitest";
import { isSeedOwnedRecord, SEED_REQUESTS } from "../../../../prisma/seed";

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

describe("Seed Ownership Guard (isSeedOwnedRecord)", () => {
  const sampleSeed = SEED_REQUESTS[0]; // Maya Lin, ORD-8801, SKU-KTL-01

  it("positively identifies matching seed records", () => {
    const existing = {
      orderId: "ORD-8801",
      itemId: "SKU-KTL-01",
      customerName: "Maya Lin",
      customerEmail: "maya.lin@example.com",
      itemName: "Matte Ceramic Pour-Over Kettle",
    };
    expect(isSeedOwnedRecord(existing, sampleSeed)).toBe(true);
  });

  it("positively identifies records with whitespace or case differences in email/name", () => {
    const existing = {
      orderId: "ORD-8801",
      itemId: "SKU-KTL-01",
      customerName: "  MAYA LIN ",
      customerEmail: " Maya.Lin@Example.com ",
      itemName: "Matte Ceramic Pour-Over Kettle",
    };
    expect(isSeedOwnedRecord(existing, sampleSeed)).toBe(true);
  });

  it("rejects real customer records with different email", () => {
    const realCustomer = {
      orderId: "ORD-8801",
      itemId: "SKU-KTL-01",
      customerName: "Maya Lin",
      customerEmail: "real.customer@corporate.org",
      itemName: "Matte Ceramic Pour-Over Kettle",
    };
    expect(isSeedOwnedRecord(realCustomer, sampleSeed)).toBe(false);
  });

  it("rejects real customer records with different customer name", () => {
    const realCustomer = {
      orderId: "ORD-8801",
      itemId: "SKU-KTL-01",
      customerName: "Jane Doe",
      customerEmail: "maya.lin@example.com",
      itemName: "Matte Ceramic Pour-Over Kettle",
    };
    expect(isSeedOwnedRecord(realCustomer, sampleSeed)).toBe(false);
  });

  it("rejects records with different orderId or itemId", () => {
    const differentOrder = {
      orderId: "ORD-9999",
      itemId: "SKU-KTL-01",
      customerName: "Maya Lin",
      customerEmail: "maya.lin@example.com",
      itemName: "Matte Ceramic Pour-Over Kettle",
    };
    expect(isSeedOwnedRecord(differentOrder, sampleSeed)).toBe(false);
  });
});

describe("Numeric Reference Sorting & Sequence Logic", () => {
  it("demonstrates why numeric comparison is required over lexicographical comparison", () => {
    const references = ["RD-9", "RD-10", "RD-99", "RD-100", "RD-00033"];

    // Lexicographical sorting incorrectly places RD-100 before RD-99
    const lexicographical = [...references].sort((a, b) => b.localeCompare(a));
    expect(lexicographical[0]).toBe("RD-99"); // In string order, "99" > "100" — this was the bug!

    // Numeric sorting extracts the number after "RD-" and compares numerically
    const extractNum = (ref: string): number => {
      const match = ref.match(/^RD-([0-9]+)$/);
      return match ? parseInt(match[1], 10) : 0;
    };

    const numericSorted = [...references].sort((a, b) => extractNum(b) - extractNum(a));
    expect(numericSorted[0]).toBe("RD-100"); // Correctly identifies RD-100 as highest!
    expect(extractNum("RD-100")).toBe(100);
    expect(extractNum("RD-00033")).toBe(33);
    expect(extractNum("RD-99")).toBe(99);
  });
});

