import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { ApiClientError } from "@/lib/api/client";

export interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  title?: string;
  className?: string;
}

export function ErrorState({
  error,
  onRetry,
  title = "Something went wrong",
  className = "",
}: ErrorStateProps) {
  let message = "An unexpected error occurred.";
  let code: string | undefined;
  let details: Record<string, string[]> | undefined;

  if (error instanceof ApiClientError) {
    message = error.message;
    code = error.code;
    details = error.details;
  } else if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  }

  return (
    <div
      className={`rounded-xl border border-rose-200 bg-rose-50/50 p-6 text-center space-y-3 ${className}`}
    >
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
        <AlertCircle className="h-5 w-5" />
      </div>
      <div>
        <h3 className="text-sm font-semibold text-rose-900">{title}</h3>
        <p className="mt-1 text-xs text-rose-700 max-w-md mx-auto leading-normal">
          {message}
        </p>
        {details && (
          <ul className="mt-2 text-left text-xs text-rose-700 max-w-md mx-auto list-disc list-inside space-y-0.5">
            {Object.entries(details).flatMap(([field, msgs]) =>
              msgs.map((m, i) => (
                <li key={`${field}-${i}`}>
                  <span className="font-semibold">{field}:</span> {m}
                </li>
              ))
            )}
          </ul>
        )}
        {code && (
          <span className="mt-2 inline-block font-mono text-[11px] text-rose-500 bg-rose-100/60 px-2 py-0.5 rounded">
            Code: {code}
          </span>
        )}
      </div>

      {onRetry && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
