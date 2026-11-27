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
import { ErrorBanner } from "@/components/ui/ErrorBanner";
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
    const fetchStats = async () => {
      try {
        const data = await apiFetch<DashboardStatsDto>("/api/requests/stats");
        if (active) {
          setStats(data);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchStats();
    return () => {
      active = false;
    };
  }, []);

  const counts = stats?.counts;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Operations Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live overview of active return requests and desk queue health.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadStats}
            disabled={loading}
            aria-label="Refresh dashboard metrics"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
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

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Link
          href="/requests"
          className="group rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium text-slate-600">Total Active</span>
            <Inbox className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {loading ? "..." : counts?.total ?? 0}
          </p>
          <span className="mt-1 block text-[11px] text-slate-500 group-hover:text-slate-900">
            View all requests &rarr;
          </span>
        </Link>

        <Link
          href="/requests?status=OPEN"
          className="group rounded-xl border border-sky-200 bg-sky-50/40 p-4 transition-all hover:border-sky-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between text-sky-700">
            <span className="text-xs font-medium">Open</span>
            <FileQuestion className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-sky-900">
            {loading ? "..." : counts?.OPEN ?? 0}
          </p>
          <span className="mt-1 block text-[11px] text-sky-700 group-hover:underline">
            Awaiting review
          </span>
        </Link>

        <Link
          href="/requests?status=IN_REVIEW"
          className="group rounded-xl border border-amber-200 bg-amber-50/40 p-4 transition-all hover:border-amber-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-xs font-medium">In Review</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-900">
            {loading ? "..." : counts?.IN_REVIEW ?? 0}
          </p>
          <span className="mt-1 block text-[11px] text-amber-700 group-hover:underline">
            Action required
          </span>
        </Link>

        <Link
          href="/requests?status=APPROVED"
          className="group rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 transition-all hover:border-emerald-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-xs font-medium">Approved</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-900">
            {loading ? "..." : counts?.APPROVED ?? 0}
          </p>
          <span className="mt-1 block text-[11px] text-emerald-700 group-hover:underline">
            Ready to complete
          </span>
        </Link>

        <Link
          href="/requests?status=REJECTED"
          className="group rounded-xl border border-rose-200 bg-rose-50/40 p-4 transition-all hover:border-rose-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-xs font-medium">Rejected</span>
            <XCircle className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-900">
            {loading ? "..." : counts?.REJECTED ?? 0}
          </p>
          <span className="mt-1 block text-[11px] text-rose-700 group-hover:underline">
            Terminal / Closed
          </span>
        </Link>

        <Link
          href="/requests?status=COMPLETED"
          className="group rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all hover:border-slate-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between text-slate-600">
            <span className="text-xs font-medium">Completed</span>
            <PackageCheck className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {loading ? "..." : counts?.COMPLETED ?? 0}
          </p>
          <span className="mt-1 block text-[11px] text-slate-500 group-hover:underline">
            Fulfilled
          </span>
        </Link>
      </div>

      {/* Recent Requests Section */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent Requests
            </h2>
            <p className="text-xs text-slate-500">
              Latest return requests submitted to the desk.
            </p>
          </div>
          <Link
            href="/requests"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Go to desk <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading recent desk requests...
          </div>
        ) : !stats?.recentRequests || stats.recentRequests.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No return requests found. Use{" "}
            <Link
              href="/requests/new"
              className="font-medium text-slate-900 underline"
            >
              New Request
            </Link>{" "}
            to create one.
          </div>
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
                    <StatusBadge status={req.status} />
                    <ReasonBadge reason={req.reason} />
                  </div>
                  <p className="text-sm font-medium text-slate-800">
                    {req.itemName}{" "}
                    <span className="font-normal text-slate-500">
                      &times; {req.quantity}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Customer: <span className="text-slate-700">{req.customerName}</span>{" "}
                    &bull; Order: <span className="font-mono text-slate-700">{req.orderId}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between sm:flex-col sm:items-end">
                  {req.resolution && (
                    <span className="text-xs font-medium text-slate-700">
                      {req.resolution}
                      {req.refundAmount !== null && ` (${formatCurrency(req.refundAmount)})`}
                    </span>
                  )}
                  <span className="text-xs text-slate-400">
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
