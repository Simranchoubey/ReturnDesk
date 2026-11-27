"use client";

import { useState } from "react";
import type { ResolutionType } from "@prisma/client";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select } from "@/components/ui/FormField";
import { ErrorState } from "@/components/ui/ErrorState";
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
    <Modal
      open={open}
      onClose={onCancel}
      title={`Approve Request ${reference}`}
      description="Select the resolution outcome. Customer and item details will lock permanently once approved (BR-04)."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {(error || localError) && (
          <ErrorState error={error ?? localError} title="Approval Validation Error" />
        )}

        <FormField label="Resolution Type" htmlFor="resolution-type" required>
          <Select
            id="resolution-type"
            value={resolution}
            onChange={(e) => {
              onClearError();
              setLocalError(null);
              const nextRes = e.target.value as ResolutionType;
              setResolution(nextRes);
              if (nextRes !== "REFUND") {
                setRefundAmountInput("");
              }
            }}
          >
            {RESOLUTION_TYPES.map((type) => (
              <option key={type} value={type}>
                {RESOLUTION_LABELS[type]}
              </option>
            ))}
          </Select>
        </FormField>

        {resolution === "REFUND" ? (
          <FormField
            label="Refund Amount (USD)"
            htmlFor="refund-amount"
            required
            hint="Strictly positive value (> 0)"
            error={localError ?? undefined}
          >
            <Input
              id="refund-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={refundAmountInput}
              onChange={(e) => {
                onClearError();
                setLocalError(null);
                setRefundAmountInput(e.target.value);
              }}
              placeholder="e.g. 59.99"
              autoFocus
            />
          </FormField>
        ) : (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 leading-normal border border-slate-200">
            Resolution <strong>{RESOLUTION_LABELS[resolution]}</strong> does not issue a cash refund. The refund amount will be set to NULL (BR-02).
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onCancel}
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
            Confirm Approval
          </Button>
        </div>
      </form>
    </Modal>
  );
}
