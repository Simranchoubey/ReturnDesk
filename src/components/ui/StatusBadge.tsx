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

/**
 * Prompt 6 Status Color Specifications:
 * OPEN: Neutral or blue (sky-700 / blue-700 on neutral blue background)
 * IN_REVIEW: Amber (amber-800 on warm amber background)
 * APPROVED: Green (emerald-800 on fresh green background)
 * REJECTED: Red (rose-800 on soft red background)
 * COMPLETED: Neutral green or dark green (emerald-950/5 text-emerald-900 ring-emerald-800/20 with dark green dot)
 */
const STATUS_STYLES: Readonly<
  Record<RequestStatus, { badge: string; dot: string }>
> = {
  OPEN: {
    badge: "bg-blue-50 text-blue-700 ring-blue-600/20",
    dot: "bg-blue-600",
  },
  IN_REVIEW: {
    badge: "bg-amber-50 text-amber-800 ring-amber-600/25",
    dot: "bg-amber-600",
  },
  APPROVED: {
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    dot: "bg-emerald-600",
  },
  REJECTED: {
    badge: "bg-rose-50 text-rose-800 ring-rose-600/20",
    dot: "bg-rose-600",
  },
  COMPLETED: {
    badge: "bg-emerald-950/5 text-emerald-900 ring-emerald-800/20",
    dot: "bg-emerald-800",
  },
};

export function StatusBadge({
  status,
  size = "md",
}: {
  status: RequestStatus;
  size?: "sm" | "md";
}) {
  const style = STATUS_STYLES[status];
  const sizeClasses =
    size === "sm"
      ? "px-2 py-0.5 text-[11px]"
      : "px-2.5 py-0.5 text-xs";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset whitespace-nowrap ${sizeClasses} ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function ReasonBadge({ reason }: { reason: ReturnReason }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200/50 whitespace-nowrap">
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
