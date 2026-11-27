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
  MessageSquare,
  Phone,
  Play,
  RefreshCw,
  Send,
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
import { ErrorBanner } from "@/components/ui/ErrorBanner";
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

  // Note form state
  const [newNoteContent, setNewNoteContent] = useState("");
  const [addingNote, setAddingNote] = useState(false);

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
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin text-slate-400" />
        Loading request details...
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="mx-auto max-w-xl space-y-4 pt-8 text-center">
        <ErrorBanner error={error ?? "Request could not be loaded."} />
        <Link
          href="/requests"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Desk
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
      description: `Move ${request.reference} to In Review? This signals that an agent has begun evaluating the return.`,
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
      description: `Are you sure you want to reject ${request.reference}? Rejection is a final decision and cannot be reversed.`,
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
      description: `Mark ${request.reference} as completed? This closes out the request and locks it permanently.`,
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
      description: `Remove ${request.reference} from the active desk? The record will remain archived in PostgreSQL but hidden from active listings.`,
      confirmLabel: "Remove Request",
      tone: "danger",
      action: async () => {
        setActionSubmitting(true);
        setActionError(null);
        try {
          await apiFetch(`/api/requests/${request.id}`, {
            method: "DELETE",
          });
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
    } catch (err) {
      setActionError(err);
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteContent.trim()) return;

    setAddingNote(true);
    setActionError(null);
    try {
      const newNote = await apiFetch<NoteDto>(
        `/api/requests/${request.id}/notes`,
        {
          method: "POST",
          body: JSON.stringify({ content: newNoteContent.trim() }),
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
      setNewNoteContent("");
    } catch (err) {
      setActionError(err);
    } finally {
      setAddingNote(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/requests"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            aria-label="Back to requests"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {request.reference}
              </h1>
              <StatusBadge status={request.status} />
              <ReasonBadge reason={request.reason} />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Raised on {formatDateTime(request.createdAt)}
            </p>
          </div>
        </div>

        {/* Legal Lifecycle Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {legalActions.canStartReview && (
            <button
              type="button"
              onClick={handleStartReview}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 text-xs font-medium text-white hover:bg-amber-700"
            >
              <Play className="h-3.5 w-3.5" />
              Start Review
            </button>
          )}

          {legalActions.canApprove && (
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setApprovalModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve
            </button>
          )}

          {legalActions.canReject && (
            <button
              type="button"
              onClick={handleReject}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </button>
          )}

          {legalActions.canComplete && (
            <button
              type="button"
              onClick={handleComplete}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Complete Return
            </button>
          )}

          {legalActions.canEdit && (
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setEditModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Details
            </button>
          )}

          {legalActions.canRemove && (
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          )}
        </div>
      </div>

      {actionError ? (
        <ErrorBanner
          error={actionError}
          onDismiss={() => setActionError(null)}
        />
      ) : null}

      {/* Main Grid: Details (Left 7 cols) & Notes (Right 5 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Details Column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Status & Resolution Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">
              Decision & Status
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-xs text-slate-500">Current Lifecycle</span>
                <div className="mt-1">
                  <StatusBadge status={request.status} />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-xs text-slate-500">Recorded Resolution</span>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  <ResolutionText
                    resolution={request.resolution}
                    refundAmount={request.refundAmount}
                  />
                </p>
              </div>
            </div>

            {!legalActions.canEdit && (
              <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <span className="font-medium text-slate-800">BR-04 Enforcement:</span> Details are locked because this request is {request.status.toLowerCase()}. Internal notes remain append-only.
              </p>
            )}
          </div>

          {/* Customer Details Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">
              Customer Information
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Full Name</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {request.customerName}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Email Address</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    <a
                      href={`mailto:${request.customerEmail}`}
                      className="hover:underline"
                    >
                      {request.customerEmail}
                    </a>
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {request.customerPhone}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Last Updated</dt>
                  <dd className="text-sm text-slate-700">
                    {formatDateTime(request.updatedAt)}
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          {/* Order & Product Details Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">
              Order & Product Details
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Order ID</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                  {request.orderId}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">Item ID / SKU</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                  {request.itemId}
                </dd>
              </div>

              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Item Name</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {request.itemName}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">Return Quantity</dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                  {request.quantity} unit{request.quantity > 1 ? "s" : ""}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">Return Reason</dt>
                <dd className="mt-1">
                  <ReasonBadge reason={request.reason} />
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Chronological Notes Column */}
        <div className="space-y-6 lg:col-span-5">
          <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-slate-500" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Internal Notes
                  </h2>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {request.notes.length}
                </span>
              </div>

              {/* Notes Timeline (Chronological) */}
              <div className="mt-4 max-h-[460px] space-y-3 overflow-y-auto pr-1">
                {request.notes.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No internal notes recorded yet. Add the first note below.
                  </p>
                ) : (
                  request.notes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 text-xs"
                    >
                      <p className="leading-relaxed text-slate-800 whitespace-pre-wrap">
                        {note.content}
                      </p>
                      <div className="mt-2 flex items-center justify-between border-t border-slate-200/60 pt-2 text-[10px] text-slate-400">
                        <span>Internal Support Agent</span>
                        <span>{formatDateTime(note.createdAt)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Append-Only Note Input Form */}
            <form onSubmit={handleAddNote} className="mt-5 border-t border-slate-100 pt-4">
              <label
                htmlFor="new-note-text"
                className="block text-xs font-medium text-slate-700"
              >
                Add Internal Note (Append-Only)
              </label>
              <textarea
                id="new-note-text"
                rows={3}
                required
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
                placeholder="Log internal update, tracking number, or warehouse note..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 focus:outline-none"
              />
              <div className="mt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={addingNote || !newNoteContent.trim()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Send className="h-3 w-3" />
                  {addingNote ? "Adding Note..." : "Add Note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Approval Resolution Modal */}
      {approvalModalOpen && (
        <ApprovalModal
          open={approvalModalOpen}
          reference={request.reference}
          isSubmitting={actionSubmitting}
          error={actionError}
          onClearError={() => setActionError(null)}
          onSubmit={handleApproveSubmit}
          onCancel={() => setApprovalModalOpen(false)}
        />
      )}

      {/* Edit Unlocked Request Modal */}
      {editModalOpen && (
        <EditRequestModal
          open={editModalOpen}
          request={request}
          isSubmitting={actionSubmitting}
          error={actionError}
          onClearError={() => setActionError(null)}
          onSubmit={handleEditSubmit}
          onCancel={() => setEditModalOpen(false)}
        />
      )}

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
    </div>
  );
}
