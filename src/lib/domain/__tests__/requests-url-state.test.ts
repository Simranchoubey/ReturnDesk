/**
 * Tests for URL-as-source-of-truth logic used in the requests list page.
 *
 * These tests verify that:
 * 1. Status filter values are correctly derived from URL search params.
 * 2. The pushFilter helper merges overrides correctly.
 * 3. Default sort values (createdAt/desc) are omitted from the URL.
 * 4. The page param is always reset when filters change.
 * 5. Null/empty overrides remove the param from the URL.
 */

import { describe, expect, it } from "vitest";
import { REQUEST_STATUSES, STATUS_LABELS } from "@/lib/domain/return-rules";

// ---------------------------------------------------------------------------
// Pure helper that replicates the pushFilter logic from requests/page.tsx
// (keeping it co-located here makes it testable without React/jsdom)
// ---------------------------------------------------------------------------
function buildFilterUrl(
  currentSearch: string,
  overrides: Record<string, string | null>
): string {
  const params = new URLSearchParams(currentSearch);
  Object.entries(overrides).forEach(([k, v]) => {
    const isDefault =
      (k === "sortBy" && v === "createdAt") ||
      (k === "sortOrder" && v === "desc");
    if (v === null || v === "" || isDefault) {
      params.delete(k);
    } else {
      params.set(k, v);
    }
  });
  params.delete("page"); // always reset page
  const qs = params.toString();
  return qs ? `/requests?${qs}` : "/requests";
}

// ---------------------------------------------------------------------------
// Helper that replicates how the component reads filter state from the URL
// ---------------------------------------------------------------------------
function deriveStateFromUrl(search: string) {
  const params = new URLSearchParams(search);
  return {
    status: params.get("status") ?? "",
    reason: params.get("reason") ?? "",
    sortBy: params.get("sortBy") ?? "createdAt",
    sortOrder: params.get("sortOrder") ?? "desc",
    page: Number(params.get("page")) || 1,
    searchQuery: params.get("search") ?? "",
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Status tab URL state", () => {
  it("derives empty status from bare /requests URL", () => {
    const state = deriveStateFromUrl("");
    expect(state.status).toBe("");
  });

  it.each(REQUEST_STATUSES)(
    "derives %s status correctly from URL param",
    (st) => {
      const state = deriveStateFromUrl(`status=${st}`);
      expect(state.status).toBe(st);
    }
  );

  it("STATUS_LABELS covers all REQUEST_STATUSES", () => {
    for (const st of REQUEST_STATUSES) {
      expect(STATUS_LABELS[st]).toBeTruthy();
    }
  });

  it("defaults sortBy to createdAt when absent", () => {
    const state = deriveStateFromUrl("status=OPEN");
    expect(state.sortBy).toBe("createdAt");
  });

  it("defaults sortOrder to desc when absent", () => {
    const state = deriveStateFromUrl("status=OPEN");
    expect(state.sortOrder).toBe("desc");
  });

  it("defaults page to 1 when absent", () => {
    const state = deriveStateFromUrl("status=OPEN");
    expect(state.page).toBe(1);
  });

  it("reads explicit page number from URL", () => {
    const state = deriveStateFromUrl("status=IN_REVIEW&page=3");
    expect(state.page).toBe(3);
  });
});

describe("pushFilter URL builder", () => {
  it("sets status param and resets page", () => {
    const url = buildFilterUrl("status=OPEN&page=2", { status: "IN_REVIEW" });
    expect(url).toBe("/requests?status=IN_REVIEW");
  });

  it("removes status param when set to empty string", () => {
    const url = buildFilterUrl("status=OPEN", { status: "" });
    expect(url).toBe("/requests");
  });

  it("removes status param when set to null", () => {
    const url = buildFilterUrl("status=OPEN", { status: null });
    expect(url).toBe("/requests");
  });

  it("preserves other params when only status changes", () => {
    const url = buildFilterUrl("status=OPEN&search=foo", { status: "REJECTED" });
    const params = new URLSearchParams(url.replace("/requests?", ""));
    expect(params.get("status")).toBe("REJECTED");
    expect(params.get("search")).toBe("foo");
  });

  it("removes page param whenever any filter changes", () => {
    const url = buildFilterUrl("status=OPEN&page=5&reason=DAMAGED", {
      status: "APPROVED",
    });
    const params = new URLSearchParams(url.replace("/requests?", ""));
    expect(params.has("page")).toBe(false);
  });

  it("omits sortBy=createdAt (default) from URL", () => {
    const url = buildFilterUrl("status=OPEN", { sortBy: "createdAt", sortOrder: "asc" });
    const params = new URLSearchParams(url.replace("/requests?", ""));
    expect(params.has("sortBy")).toBe(false);
    expect(params.get("sortOrder")).toBe("asc");
  });

  it("omits sortOrder=desc (default) from URL", () => {
    const url = buildFilterUrl("status=OPEN", { sortBy: "reference", sortOrder: "desc" });
    const params = new URLSearchParams(url.replace("/requests?", ""));
    expect(params.get("sortBy")).toBe("reference");
    expect(params.has("sortOrder")).toBe(false);
  });

  it("includes non-default sort params in URL", () => {
    const url = buildFilterUrl("", { sortBy: "reference", sortOrder: "asc" });
    expect(url).toBe("/requests?sortBy=reference&sortOrder=asc");
  });

  it("produces clean /requests URL when all filters cleared", () => {
    const url = buildFilterUrl("status=OPEN&search=foo&page=3", {
      status: null,
      search: null,
    });
    expect(url).toBe("/requests");
  });

  it("sets reason filter and resets page", () => {
    const url = buildFilterUrl("status=OPEN&page=2", { reason: "DAMAGED" });
    const params = new URLSearchParams(url.replace("/requests?", ""));
    expect(params.get("reason")).toBe("DAMAGED");
    expect(params.has("page")).toBe(false);
  });
});
