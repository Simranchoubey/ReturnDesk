"use client";

import { useState } from "react";
import type { ReturnReason } from "@prisma/client";
import { X } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { REASON_LABELS, RETURN_REASONS } from "@/lib/domain/return-rules";
import type { ReturnRequestDetailDto } from "@/lib/types/return-request";

export interface EditRequestPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  reason: ReturnReason;
}

interface EditRequestModalProps {
  open: boolean;
  request: ReturnRequestDetailDto;
  isSubmitting: boolean;
  error: unknown;
  onClearError: () => void;
  onSubmit: (payload: EditRequestPayload) => void;
  onCancel: () => void;
}

export function EditRequestModal({
  open,
  request,
  isSubmitting,
  error,
  onClearError,
  onSubmit,
  onCancel,
}: EditRequestModalProps) {
  const [form, setForm] = useState<EditRequestPayload>({
    customerName: request.customerName,
    customerEmail: request.customerEmail,
    customerPhone: request.customerPhone,
    orderId: request.orderId,
    itemId: request.itemId,
    itemName: request.itemName,
    quantity: request.quantity,
    reason: request.reason,
  });

  if (!open) return null;

  const handleClose = () => {
    onClearError();
    onCancel();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    onSubmit({
      ...form,
      quantity: Number(form.quantity),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="edit-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Edit Request {request.reference}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Only unlocked requests (Open or In Review) can have details modified.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close edit modal"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error ? <ErrorBanner error={error} /> : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="edit-customer-name"
                className="block text-sm font-medium text-slate-700"
              >
                Customer Name
              </label>
              <input
                id="edit-customer-name"
                type="text"
                required
                value={form.customerName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, customerName: e.target.value }))
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-customer-email"
                className="block text-sm font-medium text-slate-700"
              >
                Customer Email
              </label>
              <input
                id="edit-customer-email"
                type="email"
                required
                value={form.customerEmail}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    customerEmail: e.target.value,
                  }))
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-customer-phone"
                className="block text-sm font-medium text-slate-700"
              >
                Customer Phone
              </label>
              <input
                id="edit-customer-phone"
                type="text"
                required
                value={form.customerPhone}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    customerPhone: e.target.value,
                  }))
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-order-id"
                className="block text-sm font-medium text-slate-700"
              >
                Order ID
              </label>
              <input
                id="edit-order-id"
                type="text"
                required
                value={form.orderId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, orderId: e.target.value }))
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-item-id"
                className="block text-sm font-medium text-slate-700"
              >
                Item ID / SKU
              </label>
              <input
                id="edit-item-id"
                type="text"
                required
                value={form.itemId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, itemId: e.target.value }))
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="edit-item-name"
                className="block text-sm font-medium text-slate-700"
              >
                Item Name
              </label>
              <input
                id="edit-item-name"
                type="text"
                required
                value={form.itemName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, itemName: e.target.value }))
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-quantity"
                className="block text-sm font-medium text-slate-700"
              >
                Quantity
              </label>
              <input
                id="edit-quantity"
                type="number"
                min={1}
                step={1}
                required
                value={form.quantity}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    quantity: Number(e.target.value),
                  }))
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-reason"
                className="block text-sm font-medium text-slate-700"
              >
                Return Reason
              </label>
              <select
                id="edit-reason"
                value={form.reason}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    reason: e.target.value as ReturnReason,
                  }))
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
              >
                {RETURN_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {REASON_LABELS[reason]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {isSubmitting ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
