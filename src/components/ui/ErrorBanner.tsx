"use client";

import { AlertCircle, X } from "lucide-react";
import { ApiClientError } from "@/lib/api/client";

interface ErrorBannerProps {
  error: unknown;
  onDismiss?: () => void;
}

export function ErrorBanner({ error, onDismiss }: ErrorBannerProps) {
  if (!error) return null;

  const title = "Action could not be completed";
  let message = "An unexpected error occurred.";
  let code: string | null = null;
  let details: Record<string, string[]> | undefined;

  if (error instanceof ApiClientError) {
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  }

  return (
    <div
      role="alert"
      className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{title}</span>
              {code && (
                <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-rose-800">
                  {code}
                </span>
              )}
            </div>
            <p className="text-rose-800">{message}</p>
            {details && Object.keys(details).length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-rose-800">
                {Object.entries(details).map(([field, messages]) =>
                  messages.map((msg, idx) => (
                    <li key={`${field}-${idx}`}>
                      <span className="font-medium">{field}:</span> {msg}
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="rounded p-1 text-rose-600 hover:bg-rose-100 hover:text-rose-800"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
