"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileQuestion,
  Inbox,
  PackageCheck,
  PlusCircle,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Skeleton, CardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import {
  formatCurrency,
  formatShortDate,
  ReasonBadge,
  StatusBadge,
} from "@/components/ui/StatusBadge";
import { apiFetch } from "@/lib/api/client";
import type { DashboardStatsDto } from "@/lib/types/return-request";

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStatsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<DashboardStatsDto>("/api/requests/stats");
      setStats(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    apiFetch<DashboardStatsDto>("/api/requests/stats")
      .then((data) => {
        if (active) {
          setStats(data);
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
  }, []);

  const counts = stats?.counts;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Operations Dashboard"
        description="Real-time desk queue health, live status counts, and recently logged return requests."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={loadStats}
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
          onRetry={loadStats}
          title="Failed to load dashboard metrics"
        />
      ) : null}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {loading && !stats ? (
          Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)
        ) : (
          <>
            <Link
              href="/requests"
              className="group rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-xs"
            >
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium text-slate-600">Total Active</span>
                <Inbox className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                {counts?.total ?? 0}
              </p>
              <span className="mt-1 flex items-center gap-1 text-[11px] font-medium text-slate-500 group-hover:text-slate-900 transition-colors">
                View desk <ArrowRight className="h-3 w-3" />
              </span>
            </Link>

            <Link
              href="/requests?status=OPEN"
              className="group rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 transition-all hover:border-blue-300 hover:shadow-xs"
            >
              <div className="flex items-center justify-between text-blue-700">
                <span className="text-xs font-medium">Open</span>
                <FileQuestion className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-blue-900">
                {counts?.OPEN ?? 0}
              </p>
              <span className="mt-1 block text-[11px] font-medium text-blue-700 group-hover:underline">
                Awaiting review
              </span>
            </Link>

            <Link
              href="/requests?status=IN_REVIEW"
              className="group rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 transition-all hover:border-amber-300 hover:shadow-xs"
            >
              <div className="flex items-center justify-between text-amber-700">
                <span className="text-xs font-medium">In Review</span>
                <Clock className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-amber-900">
                {counts?.IN_REVIEW ?? 0}
              </p>
              <span className="mt-1 block text-[11px] font-medium text-amber-700 group-hover:underline">
                Action required
              </span>
            </Link>

            <Link
              href="/requests?status=APPROVED"
              className="group rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 transition-all hover:border-emerald-300 hover:shadow-xs"
            >
              <div className="flex items-center justify-between text-emerald-700">
                <span className="text-xs font-medium">Approved</span>
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-900">
                {counts?.APPROVED ?? 0}
              </p>
              <span className="mt-1 block text-[11px] font-medium text-emerald-700 group-hover:underline">
                Ready to fulfill
              </span>
            </Link>

            <Link
              href="/requests?status=REJECTED"
              className="group rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 transition-all hover:border-rose-300 hover:shadow-xs"
            >
              <div className="flex items-center justify-between text-rose-700">
                <span className="text-xs font-medium">Rejected</span>
                <XCircle className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-rose-900">
                {counts?.REJECTED ?? 0}
              </p>
              <span className="mt-1 block text-[11px] font-medium text-rose-700 group-hover:underline">
                Terminal closed
              </span>
            </Link>

            <Link
              href="/requests?status=COMPLETED"
              className="group rounded-xl border border-slate-200 bg-emerald-950/5 p-4 transition-all hover:border-slate-300 hover:shadow-xs"
            >
              <div className="flex items-center justify-between text-emerald-900">
                <span className="text-xs font-medium">Completed</span>
                <PackageCheck className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-950">
                {counts?.COMPLETED ?? 0}
              </p>
              <span className="mt-1 block text-[11px] font-medium text-emerald-900 group-hover:underline">
                Resolved
              </span>
            </Link>
          </>
        )}
      </div>

      {/* Recent Requests Section */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Requests
            </h2>
            <p className="text-xs text-slate-500">
              Latest return requests submitted across customer orders.
            </p>
          </div>
          <Link
            href="/requests"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            View all requests <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {loading && !stats ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : !stats?.recentRequests || stats.recentRequests.length === 0 ? (
          <EmptyState
            title="No return requests recorded yet"
            description="The queue is currently clear. Customer requests submitted via API or portal will appear here."
            action={
              <Link href="/requests/new">
                <Button variant="primary" size="sm">
                  Log First Request
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {stats.recentRequests.map((req) => (
              <Link
                key={req.id}
                href={`/requests/${req.id}`}
                className="flex flex-col gap-2 p-4 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {req.reference}
                    </span>
                    <StatusBadge status={req.status} size="sm" />
                    <ReasonBadge reason={req.reason} />
                  </div>
                  <p className="text-sm font-medium text-slate-900">
                    {req.itemName}{" "}
                    <span className="font-normal text-slate-400">
                      &times; {req.quantity}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Customer: <span className="text-slate-700">{req.customerName}</span>{" "}
                    &bull; Order: <span className="font-mono text-slate-700">{req.orderId}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between sm:flex-col sm:items-end">
                  {req.resolution ? (
                    <span className="text-xs font-medium text-slate-700">
                      {req.resolution}
                      {req.refundAmount !== null && ` (${formatCurrency(req.refundAmount)})`}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Under review</span>
                  )}
                  <span className="text-[11px] text-slate-400">
                    {formatShortDate(req.createdAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
