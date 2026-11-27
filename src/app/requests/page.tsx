"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { RequestStatus, ReturnReason } from "@prisma/client";
import {
  ArrowUpDown,
  FilterX,
  PlusCircle,
  RefreshCw,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/FormField";
import { Pagination } from "@/components/ui/Pagination";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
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
import type { PaginatedRequestsDto } from "@/lib/types/return-request";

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

  // Debounce search input by 350ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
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
    const currentQuery = searchParams.toString();
    if (queryString !== currentQuery) {
      const targetUrl = queryString ? `/requests?${queryString}` : "/requests";
      router.replace(targetUrl, { scroll: false });
    }
  }, [debouncedSearch, status, reason, sortBy, sortOrder, page, router, searchParams]);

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
      {/* Page Header */}
      <PageHeader
        title="Return Requests"
        description="Search, filter, inspect, and transition active customer return requests across orders."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={fetchRequests}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
            <Link href="/requests/new">
              <Button
                variant="primary"
                size="sm"
                icon={<PlusCircle className="h-3.5 w-3.5" />}
              >
                New Request
              </Button>
            </Link>
          </div>
        }
      />

      {error ? (
        <ErrorState
          error={error}
          onRetry={fetchRequests}
          title="Failed to load requests"
        />
      ) : null}

      {/* Filter & Control Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search Input */}
          <div className="lg:col-span-5">
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search customer, order, reference..."
              aria-label="Search requests"
            />
          </div>

          {/* Status Filter */}
          <div className="lg:col-span-3">
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              {REQUEST_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </Select>
          </div>

          {/* Reason Filter */}
          <div className="lg:col-span-2">
            <Select
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by reason"
            >
              <option value="">All Reasons</option>
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r}>
                  {REASON_LABELS[r]}
                </option>
              ))}
            </Select>
          </div>

          {/* Sorting Dropdown */}
          <div className="lg:col-span-2">
            <Select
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
              aria-label="Sort by field and direction"
            >
              <option value="createdAt-desc">Newest First</option>
              <option value="createdAt-asc">Oldest First</option>
              <option value="updatedAt-desc">Recently Updated</option>
              <option value="updatedAt-asc">Least Recently Updated</option>
              <option value="reference-asc">Reference (A-Z)</option>
              <option value="reference-desc">Reference (Z-A)</option>
              <option value="status-asc">Status (A-Z)</option>
              <option value="status-desc">Status (Z-A)</option>
            </Select>
          </div>
        </div>

        {/* Filter Summary & Quick Reset */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
            <span>
              Filtered results:{" "}
              <strong className="text-slate-900 font-semibold">
                {data ? `${data.pagination.total} matching` : "..."}
              </strong>
            </span>
            <button
              type="button"
              onClick={clearAllFilters}
              aria-label="Clear filters"
              className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 transition-colors"
            >
              <FilterX className="h-3 w-3" />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Main Listing View */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        {loading && !data ? (
          <div className="p-4">
            <TableSkeleton rows={8} cols={6} />
          </div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title={hasActiveFilters ? "No matching requests found" : "No return requests yet"}
            description={
              hasActiveFilters
                ? "No active requests match your current search and filter parameters. Try clearing your filters or refining your search term."
                : "No return requests have been logged in the desk database. Use the New Request button to create one."
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={clearAllFilters}>
                  Clear all filters
                </Button>
              ) : (
                <Link href="/requests/new">
                  <Button variant="primary" size="sm">
                    Create first request
                  </Button>
                </Link>
              )
            }
          />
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
                        className="inline-flex items-center gap-1 font-semibold hover:text-slate-900 transition-colors"
                      >
                        Reference
                        <ArrowUpDown className="h-3 w-3 text-slate-400" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("status")}
                        className="inline-flex items-center gap-1 font-semibold hover:text-slate-900 transition-colors"
                      >
                        Status
                        <ArrowUpDown className="h-3 w-3 text-slate-400" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">Customer</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Order & Item</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Reason</th>
                    <th scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("createdAt")}
                        className="inline-flex items-center gap-1 font-semibold hover:text-slate-900 transition-colors"
                      >
                        Created
                        <ArrowUpDown className="h-3 w-3 text-slate-400" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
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
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        <Link
                          href={`/requests/${req.id}`}
                          className="hover:underline"
                        >
                          {req.reference}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={req.status} size="sm" />
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {req.customerName}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {req.customerEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono text-slate-700">{req.orderId}</p>
                        <p className="text-slate-900 truncate max-w-xs">
                          {req.itemName}{" "}
                          <span className="text-slate-400">&times; {req.quantity}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <ReasonBadge reason={req.reason} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                        {formatShortDate(req.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Link href={`/requests/${req.id}`}>
                          <Button variant="secondary" size="xs">
                            View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View (<640px) */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {data.items.map((req) => (
                <Link
                  key={req.id}
                  href={`/requests/${req.id}`}
                  className="block p-4 transition-colors hover:bg-slate-50/80 active:bg-slate-100"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {req.reference}
                    </span>
                    <StatusBadge status={req.status} size="sm" />
                  </div>

                  <p className="mt-1.5 text-sm font-medium text-slate-900">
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

            {/* Pagination Component */}
            <Pagination
              pagination={data.pagination}
              onPageChange={(newPage) => setPage(newPage)}
              loading={loading}
            />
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
        <div className="p-8">
          <TableSkeleton rows={6} cols={5} />
        </div>
      }
    >
      <RequestsListContent />
    </Suspense>
  );
}
