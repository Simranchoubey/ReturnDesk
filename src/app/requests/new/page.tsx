import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RequestForm } from "@/components/requests/RequestForm";

export default function NewRequestPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/requests"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          aria-label="Back to requests"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Create Return Request
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Log a new customer return or replacement against an existing order.
          </p>
        </div>
      </div>

      <RequestForm />
    </div>
  );
}
