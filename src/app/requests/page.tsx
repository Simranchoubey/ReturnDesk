"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { RequestStatus, ReturnReason } from "@prisma/client";
import {
  AlertCircle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FilterX,
  PlusCircle,
  RefreshCw,
  Search,
} from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import {
  ReasonBadge,
  StatusBadge,
  formatShortDate,
} from "@/components/ui/StatusBadge";
import { apiFetch } from "@/lib/api/client";
import {
  REASON_LABELS,
  REQUEST_STATUSES,
  RETURN_REASONS,
  STATUS_LABELS,
  type SortableField,
  type SortDirection,
} from "@/lib/domain/return-rules";
import type {
  PaginatedRequestsDto,
} from "@/lib/types/return-request";

function RequestsListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // URL state synchronization
  const initialSearch = searchParams.get("search") ?? "";
  const initialStatus = (searchParams.get("status") as RequestStatus) || "";
  const initialReason = (searchParams.get("reason") as ReturnReason) || "";
  const initialSortBy = (searchParams.get("sortBy") as SortableField) || "createdAt";
  const initialSortOrder = (searchParams.get("sortOrder") as SortDirection) || "desc";
  const initialPage = Number(searchParams.get("page")) || 1;

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [status, setStatus] = useState<string>(initialStatus);
  const [reason, setReason] = useState<string>(initialReason);
  const [sortBy, setSortBy] = useState<SortableField>(initialSortBy);
  const [sortOrder, setSortOrder] = useState<SortDirection>(initialSortOrder);
  const [page, setPage] = useState<number>(initialPage);

  const [data, setData] = useState<PaginatedRequestsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Debounce search input by 350ms to prevent firing on every keystroke
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1); // reset to page 1 on search change
    }, 350);

    return () => clearTimeout(handler);
  }, [searchInput]);

  // Sync to URL search parameters for shareability
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (status) params.set("status", status);
    if (reason) params.set("reason", reason);
    if (sortBy !== "createdAt") params.set("sortBy", sortBy);
    if (sortOrder !== "desc") params.set("sortOrder", sortOrder);
    if (page > 1) params.set("page", String(page));

    const queryString = params.toString();
    const targetUrl = queryString ? `/requests?${queryString}` : "/requests";
    router.replace(targetUrl, { scroll: false });
  }, [debouncedSearch, status, reason, sortBy, sortOrder, page, router]);

  // Fetch from server API
  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);

    const queryParams = new URLSearchParams();
    if (debouncedSearch) queryParams.set("search", debouncedSearch);
    if (status) queryParams.set("status", status);
    if (reason) queryParams.set("reason", reason);
    queryParams.set("sortBy", sortBy);
    queryParams.set("sortOrder", sortOrder);
    queryParams.set("page", String(page));
    queryParams.set("limit", "10");

    try {
      const res = await apiFetch<PaginatedRequestsDto>(
        `/api/requests?${queryParams.toString()}`
      );
      setData(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, reason, sortBy, sortOrder, page]);

  useEffect(() => {
    let active = true;
    const queryParams = new URLSearchParams();
    if (debouncedSearch) queryParams.set("search", debouncedSearch);
    if (status) queryParams.set("status", status);
    if (reason) queryParams.set("reason", reason);
    queryParams.set("sortBy", sortBy);
    queryParams.set("sortOrder", sortOrder);
    queryParams.set("page", String(page));
    queryParams.set("limit", "10");

    apiFetch<PaginatedRequestsDto>(`/api/requests?${queryParams.toString()}`)
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedSearch, status, reason, sortBy, sortOrder, page]);

  const hasActiveFilters = Boolean(
    debouncedSearch || status || reason || sortBy !== "createdAt" || sortOrder !== "desc"
  );

  const clearAllFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatus("");
    setReason("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setPage(1);
  };

  const toggleSort = (field: SortableField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
    setPage(1);
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Return Requests
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Search, filter, and process active return requests across orders.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchRequests}
            disabled={loading}
            aria-label="Refresh requests"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          <Link
            href="/requests/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            New Request
          </Link>
        </div>
      </div>

      {error ? (
        <ErrorBanner error={error} onDismiss={() => setError(null)} />
      ) : null}

      {/* Controls Bar: Search, Status, Reason, Sorting */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* Debounced Search */}
          <div className="relative lg:col-span-4">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search customer, order, reference..."
              aria-label="Search requests"
              className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50/50 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:ring-1 focus:ring-slate-900 focus:outline-none"
            />
          </div>

          {/* Status Filter */}
          <div className="lg:col-span-3">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            >
              <option value="">All Statuses</option>
              {REQUEST_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          {/* Reason Filter */}
          <div className="lg:col-span-3">
            <select
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by reason"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            >
              <option value="">All Reasons</option>
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r}>
                  {REASON_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Controls */}
          <div className="flex items-center gap-2 lg:col-span-2">
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split("-") as [
                  SortableField,
                  SortDirection,
                ];
                setSortBy(sb);
                setSortOrder(so);
                setPage(1);
              }}
              aria-label="Sort by field and order"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            >
              <option value="createdAt-desc">Newest First</option>
              <option value="createdAt-asc">Oldest First</option>
              <option value="updatedAt-desc">Recently Updated</option>
              <option value="reference-asc">Reference (A-Z)</option>
              <option value="reference-desc">Reference (Z-A)</option>
              <option value="status-asc">Status (A-Z)</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              Showing filtered results (
              {data ? `${data.pagination.total} matching` : "..."})
            </span>
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900"
            >
              <FilterX className="h-3 w-3" />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Main Listing: Responsive Card Layout for Mobile (<640px) & Table for Desktop (>=640px) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading && !data ? (
          <div className="p-12 text-center text-sm text-slate-500">
            <RefreshCw className="mx-auto h-6 w-6 animate-spin text-slate-400" />
            <p className="mt-2">Loading return requests from server...</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-12 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-slate-300" />
            <h3 className="mt-2 text-sm font-semibold text-slate-900">
              No return requests found
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {hasActiveFilters
                ? "No active requests match your search and filter criteria."
                : "No return requests have been logged yet."}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear all filters
              </button>
            ) : (
              <Link
                href="/requests/new"
                className="mt-4 inline-flex h-8 items-center rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800"
              >
                Create first request
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="border-b border-slate-200 bg-slate-50/80 font-medium text-slate-700">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("reference")}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Reference
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("status")}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Status
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3">Customer</th>
                    <th scope="col" className="px-4 py-3">Order & Product</th>
                    <th scope="col" className="px-4 py-3">Reason</th>
                    <th scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("createdAt")}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Created
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((req) => (
                    <tr
                      key={req.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5 font-mono font-semibold text-slate-900">
                        <Link
                          href={`/requests/${req.id}`}
                          className="hover:underline"
                        >
                          {req.reference}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {req.customerName}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {req.customerEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-slate-700">{req.orderId}</p>
                        <p className="text-slate-900">
                          {req.itemName}{" "}
                          <span className="text-slate-400">&times; {req.quantity}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <ReasonBadge reason={req.reason} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                        {formatShortDate(req.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <Link
                          href={`/requests/${req.id}`}
                          className="inline-flex h-7 items-center rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (<640px) */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {data.items.map((req) => (
                <Link
                  key={req.id}
                  href={`/requests/${req.id}`}
                  className="block p-4 transition-colors hover:bg-slate-50/80"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {req.reference}
                    </span>
                    <StatusBadge status={req.status} />
                  </div>

                  <p className="mt-2 text-sm font-medium text-slate-900">
                    {req.itemName}{" "}
                    <span className="font-normal text-slate-400">
                      &times; {req.quantity}
                    </span>
                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span>{req.customerName}</span>
                    <span>&bull;</span>
                    <span className="font-mono text-slate-700">{req.orderId}</span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                    <ReasonBadge reason={req.reason} />
                    <span className="text-slate-400">
                      {formatShortDate(req.createdAt)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {/* Server-Side Pagination Bar */}
            <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="text-xs text-slate-500">
                Showing{" "}
                <span className="font-medium text-slate-900">
                  {data.pagination.total === 0
                    ? 0
                    : (data.pagination.page - 1) * data.pagination.limit + 1}
                </span>{" "}
                to{" "}
                <span className="font-medium text-slate-900">
                  {Math.min(
                    data.pagination.page * data.pagination.limit,
                    data.pagination.total
                  )}
                </span>{" "}
                of{" "}
                <span className="font-medium text-slate-900">
                  {data.pagination.total}
                </span>{" "}
                requests
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={!data.pagination.hasPrevPage || loading}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="text-xs text-slate-600">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={!data.pagination.hasNextPage || loading}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function RequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-sm text-slate-500">
          Loading desk...
        </div>
      }
    >
      <RequestsListContent />
    </Suspense>
  );
}
