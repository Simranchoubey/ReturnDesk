import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { RequestForm } from "@/components/requests/RequestForm";

export default function NewRequestPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Create Return Request"
        description="Log an item return, size exchange, or damage dispute. A server-generated reference sequence will be atomically assigned."
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Requests", href: "/requests" },
          { label: "New Request" },
        ]}
        actions={
          <Link href="/requests">
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeft className="h-3.5 w-3.5" />}
            >
              Back to Desk
            </Button>
          </Link>
        }
      />

      <RequestForm />
    </div>
  );
}
