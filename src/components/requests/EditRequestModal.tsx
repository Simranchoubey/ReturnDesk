"use client";

import { useState } from "react";
import type { ReturnReason } from "@prisma/client";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select } from "@/components/ui/FormField";
import { ErrorState } from "@/components/ui/ErrorState";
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
    <Modal
      open={open}
      onClose={handleClose}
      title={`Edit Request ${request.reference}`}
      description="Only unlocked requests (Open or In Review) can have customer and product details modified (BR-04)."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? <ErrorState error={error} title="Update error" /> : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField label="Customer Name" htmlFor="edit-name" required>
              <Input
                id="edit-name"
                type="text"
                required
                value={form.customerName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, customerName: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div>
            <FormField label="Customer Email" htmlFor="edit-email" required>
              <Input
                id="edit-email"
                type="email"
                required
                value={form.customerEmail}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, customerEmail: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div>
            <FormField label="Customer Phone" htmlFor="edit-phone" required>
              <Input
                id="edit-phone"
                type="tel"
                required
                value={form.customerPhone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, customerPhone: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div>
            <FormField label="Order ID" htmlFor="edit-orderId" required>
              <Input
                id="edit-orderId"
                type="text"
                required
                value={form.orderId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, orderId: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div>
            <FormField label="Item ID / SKU" htmlFor="edit-itemId" required>
              <Input
                id="edit-itemId"
                type="text"
                required
                value={form.itemId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, itemId: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div className="sm:col-span-2">
            <FormField label="Item Name" htmlFor="edit-itemName" required>
              <Input
                id="edit-itemName"
                type="text"
                required
                value={form.itemName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, itemName: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div>
            <FormField label="Quantity" htmlFor="edit-quantity" required>
              <Input
                id="edit-quantity"
                type="number"
                min="1"
                step="1"
                required
                value={form.quantity}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    quantity: Number(e.target.value),
                  }))
                }
              />
            </FormField>
          </div>

          <div>
            <FormField label="Return Reason" htmlFor="edit-reason" required>
              <Select
                id="edit-reason"
                value={form.reason}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    reason: e.target.value as ReturnReason,
                  }))
                }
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

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={isSubmitting}
          >
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
