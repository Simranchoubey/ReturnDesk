import type {
  RequestStatus,
  ResolutionType,
  ReturnReason,
} from "@prisma/client";
import {
  REASON_LABELS,
  RESOLUTION_LABELS,
  STATUS_LABELS,
} from "@/lib/domain/return-rules";

const STATUS_STYLES: Readonly<
  Record<RequestStatus, { badge: string; dot: string }>
> = {
  OPEN: {
    badge: "bg-sky-50 text-sky-800 ring-sky-600/20",
    dot: "bg-sky-500",
  },
  IN_REVIEW: {
    badge: "bg-amber-50 text-amber-800 ring-amber-600/25",
    dot: "bg-amber-500",
  },
  APPROVED: {
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  REJECTED: {
    badge: "bg-rose-50 text-rose-800 ring-rose-600/20",
    dot: "bg-rose-500",
  },
  COMPLETED: {
    badge: "bg-slate-100 text-slate-700 ring-slate-500/20",
    dot: "bg-slate-500",
  },
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function ReasonBadge({ reason }: { reason: ReturnReason }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap">
      {REASON_LABELS[reason]}
    </span>
  );
}

export function ResolutionText({
  resolution,
  refundAmount,
}: {
  resolution: ResolutionType | null;
  refundAmount: number | null;
}) {
  if (!resolution) {
    return <span className="text-slate-400">Pending decision</span>;
  }

  if (resolution === "REFUND" && refundAmount !== null) {
    return (
      <span className="font-medium text-slate-900">
        {RESOLUTION_LABELS[resolution]} ({formatCurrency(refundAmount)})
      </span>
    );
  }

  return (
    <span className="font-medium text-slate-900">
      {RESOLUTION_LABELS[resolution]}
    </span>
  );
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}
