"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReturnReason } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select } from "@/components/ui/FormField";
import { ErrorState } from "@/components/ui/ErrorState";
import { useToast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/api/client";
import { REASON_LABELS, RETURN_REASONS } from "@/lib/domain/return-rules";
import type { ReturnRequestDto } from "@/lib/types/return-request";

export function RequestForm() {
  const router = useRouter();
  const toast = useToast();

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
      setError("Quantity must be a positive whole number.");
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

      toast.success(
        "Request Created",
        `Assigned reference ${created.reference} in status OPEN.`
      );
      router.push(`/requests/${created.id}`);
    } catch (err) {
      setError(err);
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-7"
    >
      {error ? (
        <ErrorState
          error={error}
          title="Submission failed"
        />
      ) : null}

      <div className="rounded-lg border border-blue-200/70 bg-blue-50/40 p-3 text-xs text-blue-900 leading-normal">
        A monotonic reference sequence (e.g.{" "}
        <span className="font-mono font-semibold">RD-00033</span>) will be
        automatically and safely allocated by the server transaction upon submission.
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
            Customer identity and contact channels for dispatching status notifications.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField label="Customer Name" htmlFor="customer-name" required>
              <Input
                id="customer-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Maya Lin"
              />
            </FormField>
          </div>

          <div>
            <FormField label="Email Address" htmlFor="customer-email" required>
              <Input
                id="customer-email"
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="maya@example.com"
              />
            </FormField>
          </div>

          <div>
            <FormField label="Phone Number" htmlFor="customer-phone" required hint="E.164 or formatted">
              <Input
                id="customer-phone"
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+1-415-555-0142"
              />
            </FormField>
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
            Product catalog and original order details to be returned or replaced.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <FormField label="Order ID" htmlFor="order-id" required hint="e.g. ORD-9042">
              <Input
                id="order-id"
                type="text"
                required
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="ORD-9042"
              />
            </FormField>
          </div>

          <div>
            <FormField label="Item ID / SKU" htmlFor="item-id" required hint="e.g. SKU-104">
              <Input
                id="item-id"
                type="text"
                required
                value={itemId}
                onChange={(e) => setItemId(e.target.value)}
                placeholder="SKU-104"
              />
            </FormField>
          </div>

          <div className="sm:col-span-2">
            <FormField label="Item Name" htmlFor="item-name" required>
              <Input
                id="item-name"
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Ceramic Pour-Over Kettle (Matte Black)"
              />
            </FormField>
          </div>

          <div>
            <FormField label="Quantity" htmlFor="quantity" required>
              <Input
                id="quantity"
                type="number"
                min="1"
                step="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </FormField>
          </div>

          <div>
            <FormField label="Return Reason" htmlFor="reason" required>
              <Select
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as ReturnReason)}
              >
                {RETURN_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {REASON_LABELS[r]}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
        </div>
      </section>

      {/* Form Submission Actions */}
      <div className="flex flex-col-reverse gap-3 pt-3 sm:flex-row sm:items-center sm:justify-end border-t border-slate-100">
        <Link href="/requests">
          <Button variant="secondary" size="md">
            Cancel
          </Button>
        </Link>
        <Button
          type="submit"
          variant="primary"
          size="md"
          loading={isSubmitting}
        >
          Create Return Request
        </Button>
      </div>
    </form>
  );
}
