"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReturnReason } from "@prisma/client";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { apiFetch } from "@/lib/api/client";
import { REASON_LABELS, RETURN_REASONS } from "@/lib/domain/return-rules";
import type { ReturnRequestDto } from "@/lib/types/return-request";

export function RequestForm() {
  const router = useRouter();
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderId, setOrderId] = useState("");
  const [itemId, setItemId] = useState("");
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState<ReturnReason>("DAMAGED");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedQuantity = Number(quantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setError("Quantity must be a whole number of at least 1.");
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await apiFetch<ReturnRequestDto>("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          orderId,
          itemId,
          itemName,
          quantity: parsedQuantity,
          reason,
        }),
      });
      router.push(`/requests/${created.id}`);
    } catch (err) {
      setError(err);
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      {error ? (
        <ErrorBanner error={error} onDismiss={() => setError(null)} />
      ) : null}

      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        A unique human-readable reference (e.g.{" "}
        <span className="font-mono font-medium text-slate-800">RD-00033</span>)
        will be automatically assigned by the server when the request is saved.
      </div>

      {/* Customer Information */}
      <section aria-labelledby="customer-section-title" className="space-y-4">
        <div className="border-b border-slate-100 pb-2">
          <h2
            id="customer-section-title"
            className="text-sm font-semibold text-slate-900"
          >
            Customer Information
          </h2>
          <p className="text-xs text-slate-500">
            Who raised the return and how support can reach them.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="customer-name"
              className="block text-sm font-medium text-slate-700"
            >
              Customer Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="customer-name"
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Maya Lin"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="customer-email"
              className="block text-sm font-medium text-slate-700"
            >
              Email Address <span className="text-rose-600">*</span>
            </label>
            <input
              id="customer-email"
              type="email"
              required
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="maya@example.com"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="customer-phone"
              className="block text-sm font-medium text-slate-700"
            >
              Phone Number <span className="text-rose-600">*</span>
            </label>
            <input
              id="customer-phone"
              type="tel"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+1-415-555-0142"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Order & Product Information */}
      <section aria-labelledby="order-section-title" className="space-y-4">
        <div className="border-b border-slate-100 pb-2">
          <h2
            id="order-section-title"
            className="text-sm font-semibold text-slate-900"
          >
            Order & Product Details
          </h2>
          <p className="text-xs text-slate-500">
            At most one live request can exist per order and item combination.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="order-id"
              className="block text-sm font-medium text-slate-700"
            >
              Order ID <span className="text-rose-600">*</span>
            </label>
            <input
              id="order-id"
              type="text"
              required
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="e.g. ORD-9042"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="item-id"
              className="block text-sm font-medium text-slate-700"
            >
              Item ID / SKU <span className="text-rose-600">*</span>
            </label>
            <input
              id="item-id"
              type="text"
              required
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              placeholder="e.g. SKU-KTL-01"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="item-name"
              className="block text-sm font-medium text-slate-700"
            >
              Item Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="item-name"
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. Matte Ceramic Pour-Over Kettle"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="quantity"
              className="block text-sm font-medium text-slate-700"
            >
              Quantity <span className="text-rose-600">*</span>
            </label>
            <input
              id="quantity"
              type="number"
              min={1}
              step={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="return-reason"
              className="block text-sm font-medium text-slate-700"
            >
              Return Reason <span className="text-rose-600">*</span>
            </label>
            <select
              id="return-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as ReturnReason)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
            >
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r}>
                  {REASON_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <Link
          href="/requests"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {isSubmitting ? "Creating Request..." : "Create Return Request"}
        </button>
      </div>
    </form>
  );
}
