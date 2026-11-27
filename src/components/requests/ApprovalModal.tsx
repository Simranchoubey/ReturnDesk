"use client";

import { useState } from "react";
import type { ResolutionType } from "@prisma/client";
import { X } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { RESOLUTION_LABELS, RESOLUTION_TYPES } from "@/lib/domain/return-rules";

interface ApprovalModalProps {
  open: boolean;
  reference: string;
  isSubmitting: boolean;
  error: unknown;
  onClearError: () => void;
  onSubmit: (payload: {
    resolution: ResolutionType;
    refundAmount: number | null;
  }) => void;
  onCancel: () => void;
}

export function ApprovalModal({
  open,
  reference,
  isSubmitting,
  error,
  onClearError,
  onSubmit,
  onCancel,
}: ApprovalModalProps) {
  const [resolution, setResolution] = useState<ResolutionType>("REFUND");
  const [refundAmountInput, setRefundAmountInput] = useState<string>("");
  const [localError, setLocalError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    if (resolution === "REFUND") {
      const parsed = Number(refundAmountInput);
      if (
        refundAmountInput.trim() === "" ||
        !Number.isFinite(parsed) ||
        parsed <= 0
      ) {
        setLocalError("Please enter a positive refund amount greater than 0.");
        return;
      }
      onSubmit({
        resolution: "REFUND",
        refundAmount: Math.round(parsed * 100) / 100,
      });
      return;
    }

    onSubmit({
      resolution,
      refundAmount: null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approval-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="approval-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Approve Request {reference}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Select a resolution. Customer and item details will lock once approved.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close approval modal"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {(error || localError) && (
            <ErrorBanner error={error ?? localError} />
          )}

          <fieldset>
            <legend className="text-sm font-medium text-slate-700">
              Resolution Type
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2">
              {RESOLUTION_TYPES.map((type) => {
                const selected = resolution === type;
                return (
                  <label
                    key={type}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                      selected
                        ? "border-slate-900 bg-slate-50 font-medium text-slate-900"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="resolution"
                        value={type}
                        checked={selected}
                        onChange={() => {
                          setResolution(type);
                          setLocalError(null);
                          onClearError();
                        }}
                        className="h-4 w-4 accent-slate-900"
                      />
                      {RESOLUTION_LABELS[type]}
                    </span>
                    <span className="text-xs text-slate-400">
                      {type === "REFUND" ? "Amount required" : "No refund amount"}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {resolution === "REFUND" && (
            <div>
              <label
                htmlFor="refund-amount-input"
                className="block text-sm font-medium text-slate-700"
              >
                Refund Amount (USD) <span className="text-rose-600">*</span>
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                  $
                </span>
                <input
                  id="refund-amount-input"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={refundAmountInput}
                  onChange={(e) => {
                    setRefundAmountInput(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder="0.00"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-7 text-sm text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting ? "Approving..." : "Confirm Approval"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
