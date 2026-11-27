"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { ResolutionType } from "@prisma/client";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  Mail,
  Package,
  Phone,
  Play,
  Trash2,
  User,
  XCircle,
} from "lucide-react";
import { ApprovalModal } from "@/components/requests/ApprovalModal";
import {
  EditRequestModal,
  type EditRequestPayload,
} from "@/components/requests/EditRequestModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { NotesTimeline } from "@/components/requests/NotesTimeline";
import { useToast } from "@/components/ui/Toast";
import {
  formatDateTime,
  ReasonBadge,
  ResolutionText,
  StatusBadge,
} from "@/components/ui/StatusBadge";
import { apiFetch } from "@/lib/api/client";
import { getLegalActions } from "@/lib/domain/return-rules";
import type {
  NoteDto,
  ReturnRequestDetailDto,
} from "@/lib/types/return-request";

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const id = params?.id;

  const [request, setRequest] = useState<ReturnRequestDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);

  // Modals state
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    tone?: "primary" | "danger";
    action: () => Promise<void>;
  }>({
    open: false,
    title: "",
    description: "",
    confirmLabel: "",
    action: async () => {},
  });

  const [actionSubmitting, setActionSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;

    apiFetch<ReturnRequestDetailDto>(`/api/requests/${id}`)
      .then((data) => {
        if (active) {
          setRequest(data);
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
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
          <div className="lg:col-span-5">
            <Skeleton className="h-96 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="mx-auto max-w-xl space-y-4 pt-8 text-center">
        <ErrorState
          error={error ?? "Request could not be loaded."}
          title="Request Not Found"
        />
        <Link href="/requests">
          <Button variant="secondary" size="sm" icon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to Return Desk
          </Button>
        </Link>
      </div>
    );
  }

  const legalActions = getLegalActions(request.status);

  // Status transitions
  const handleStartReview = () => {
    setConfirmDialog({
      open: true,
      title: "Start Review Process",
      description: `Transition ${request.reference} to In Review? This signals that an agent has taken ownership of evaluating this return.`,
      confirmLabel: "Start Review",
      tone: "primary",
      action: async () => {
        setActionSubmitting(true);
        setActionError(null);
        try {
          const updated = await apiFetch<ReturnRequestDetailDto>(
            `/api/requests/${request.id}/status`,
            {
              method: "PATCH",
              body: JSON.stringify({ status: "IN_REVIEW" }),
            }
          );
          setRequest(updated);
          setConfirmDialog((prev) => ({ ...prev, open: false }));
          toast.success("Review Started", `${request.reference} is now IN_REVIEW.`);
        } catch (err) {
          setActionError(err);
        } finally {
          setActionSubmitting(false);
        }
      },
    });
  };

  const handleApproveSubmit = async (payload: {
    resolution: ResolutionType;
    refundAmount: number | null;
  }) => {
    setActionSubmitting(true);
    setActionError(null);
    try {
      const updated = await apiFetch<ReturnRequestDetailDto>(
        `/api/requests/${request.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: "APPROVED",
            resolution: payload.resolution,
            refundAmount: payload.refundAmount,
          }),
        }
      );
      setRequest(updated);
      setApprovalModalOpen(false);
      toast.success(
        "Request Approved",
        `Approved with resolution ${payload.resolution}. Customer details are now locked.`
      );
    } catch (err) {
      setActionError(err);
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleReject = () => {
    setConfirmDialog({
      open: true,
      title: "Reject Return Request",
      description: `Are you sure you want to reject ${request.reference}? Rejection is a permanent terminal state (BR-01).`,
      confirmLabel: "Reject Request",
      tone: "danger",
      action: async () => {
        setActionSubmitting(true);
        setActionError(null);
        try {
          const updated = await apiFetch<ReturnRequestDetailDto>(
            `/api/requests/${request.id}/status`,
            {
              method: "PATCH",
              body: JSON.stringify({ status: "REJECTED" }),
            }
          );
          setRequest(updated);
          setConfirmDialog((prev) => ({ ...prev, open: false }));
          toast.error("Request Rejected", `${request.reference} is now in terminal REJECTED status.`);
        } catch (err) {
          setActionError(err);
        } finally {
          setActionSubmitting(false);
        }
      },
    });
  };

  const handleComplete = () => {
    setConfirmDialog({
      open: true,
      title: "Complete Return Request",
      description: `Mark ${request.reference} as completed? This confirms warehouse receipt or refund issuance and closes the case permanently.`,
      confirmLabel: "Complete Request",
      tone: "primary",
      action: async () => {
        setActionSubmitting(true);
        setActionError(null);
        try {
          const updated = await apiFetch<ReturnRequestDetailDto>(
            `/api/requests/${request.id}/status`,
            {
              method: "PATCH",
              body: JSON.stringify({ status: "COMPLETED" }),
            }
          );
          setRequest(updated);
          setConfirmDialog((prev) => ({ ...prev, open: false }));
          toast.success("Request Completed", `${request.reference} has been marked COMPLETED.`);
        } catch (err) {
          setActionError(err);
        } finally {
          setActionSubmitting(false);
        }
      },
    });
  };

  const handleRemove = () => {
    setConfirmDialog({
      open: true,
      title: "Remove from Active Desk",
      description: `Soft-delete ${request.reference} from the active desk? The record will remain archived in PostgreSQL but hidden from active queues (BR-05).`,
      confirmLabel: "Remove Request",
      tone: "danger",
      action: async () => {
        setActionSubmitting(true);
        setActionError(null);
        try {
          await apiFetch(`/api/requests/${request.id}`, {
            method: "DELETE",
          });
          toast.info("Request Removed", `${request.reference} was archived from active desk.`);
          router.push("/requests");
        } catch (err) {
          setActionError(err);
          setActionSubmitting(false);
        }
      },
    });
  };

  const handleEditSubmit = async (payload: EditRequestPayload) => {
    setActionSubmitting(true);
    setActionError(null);
    try {
      const updated = await apiFetch<ReturnRequestDetailDto>(
        `/api/requests/${request.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
      setRequest(updated);
      setEditModalOpen(false);
      toast.success("Details Updated", `Saved changes to ${request.reference}.`);
    } catch (err) {
      setActionError(err);
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleAddNote = async (content: string) => {
    const newNote = await apiFetch<NoteDto>(
      `/api/requests/${request.id}/notes`,
      {
        method: "POST",
        body: JSON.stringify({ content }),
      }
    );
    setRequest((prev) =>
      prev
        ? {
            ...prev,
            notes: [...prev.notes, newNote],
          }
        : prev
    );
    toast.success("Note Appended", "Internal note added to chronological audit log.");
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title={request.reference}
        badge={<StatusBadge status={request.status} />}
        description={`Raised on ${formatDateTime(request.createdAt)} • Last updated ${formatDateTime(request.updatedAt)}`}
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Requests", href: "/requests" },
          { label: request.reference },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {legalActions.canStartReview && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleStartReview}
                icon={<Play className="h-3.5 w-3.5" />}
                className="bg-amber-600 hover:bg-amber-700"
              >
                Start Review
              </Button>
            )}

            {legalActions.canApprove && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setActionError(null);
                  setApprovalModalOpen(true);
                }}
                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                Approve
              </Button>
            )}

            {legalActions.canReject && (
              <Button
                variant="danger"
                size="sm"
                onClick={handleReject}
                icon={<XCircle className="h-3.5 w-3.5" />}
              >
                Reject
              </Button>
            )}

            {legalActions.canComplete && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleComplete}
                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
              >
                Complete Return
              </Button>
            )}

            {legalActions.canEdit && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setActionError(null);
                  setEditModalOpen(true);
                }}
                icon={<Edit3 className="h-3.5 w-3.5" />}
              >
                Edit Details
              </Button>
            )}

            {legalActions.canRemove && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRemove}
                icon={<Trash2 className="h-3.5 w-3.5 text-rose-600" />}
                className="text-rose-600 hover:bg-rose-50 hover:border-rose-200"
              >
                Remove
              </Button>
            )}
          </div>
        }
      />

      {actionError ? (
        <ErrorState
          error={actionError}
          title="Action Failed"
        />
      ) : null}

      {/* Main Grid: Details (Left 7 cols) & Notes (Right 5 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Details Column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Status & Decision Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Decision & Lifecycle Status
              </h2>
              <ReasonBadge reason={request.reason} />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50/70 p-3 border border-slate-200/60">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Current Lifecycle
                </span>
                <div className="mt-1.5">
                  <StatusBadge status={request.status} />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50/70 p-3 border border-slate-200/60">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Approved Resolution
                </span>
                <p className="mt-1.5 text-xs sm:text-sm font-medium text-slate-900">
                  <ResolutionText
                    resolution={request.resolution}
                    refundAmount={request.refundAmount}
                  />
                </p>
              </div>
            </div>

            {!legalActions.canEdit && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 border border-slate-200/70">
                <strong className="text-slate-800">BR-04 Enforcement:</strong> Request details are locked because this request is in status {request.status}. Internal operations notes remain open and append-only.
              </p>
            )}
          </div>

          {/* Customer Details Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3.5">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2.5">
              Customer Information
            </h2>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <dt className="text-xs text-slate-400 font-medium">Customer Name</dt>
                  <dd className="text-sm font-semibold text-slate-900">
                    {request.customerName}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <dt className="text-xs text-slate-400 font-medium">Email Address</dt>
                  <dd className="text-sm font-medium text-slate-900 truncate">
                    <a
                      href={`mailto:${request.customerEmail}`}
                      className="hover:underline text-blue-600"
                    >
                      {request.customerEmail}
                    </a>
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <dt className="text-xs text-slate-400 font-medium">Phone</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {request.customerPhone}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <dt className="text-xs text-slate-400 font-medium">Created Timestamp</dt>
                  <dd className="text-xs font-medium text-slate-700">
                    {formatDateTime(request.createdAt)}
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          {/* Product & Order Details Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3.5">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2.5">
              Product & Order Details
            </h2>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <Package className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <dt className="text-xs text-slate-400 font-medium">Order Reference</dt>
                  <dd className="font-mono text-sm font-semibold text-slate-900">
                    {request.orderId}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Package className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <dt className="text-xs text-slate-400 font-medium">Product SKU / ID</dt>
                  <dd className="font-mono text-sm font-semibold text-slate-900">
                    {request.itemId}
                  </dd>
                </div>
              </div>

              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-400 font-medium">Item Name & Quantity</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {request.itemName}{" "}
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700 font-normal">
                    Qty: {request.quantity}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right Column: Notes Timeline */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <NotesTimeline
              requestId={request.id}
              notes={request.notes}
              onAddNote={handleAddNote}
            />
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        description={confirmDialog.description}
        confirmLabel={confirmDialog.confirmLabel}
        tone={confirmDialog.tone}
        isSubmitting={actionSubmitting}
        onConfirm={confirmDialog.action}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />

      {/* Approval Modal */}
      <ApprovalModal
        open={approvalModalOpen}
        reference={request.reference}
        isSubmitting={actionSubmitting}
        error={actionError}
        onClearError={() => setActionError(null)}
        onSubmit={handleApproveSubmit}
        onCancel={() => setApprovalModalOpen(false)}
      />

      {/* Edit Details Modal */}
      <EditRequestModal
        open={editModalOpen}
        request={request}
        isSubmitting={actionSubmitting}
        error={actionError}
        onClearError={() => setActionError(null)}
        onSubmit={handleEditSubmit}
        onCancel={() => setEditModalOpen(false)}
      />
    </div>
  );
}
