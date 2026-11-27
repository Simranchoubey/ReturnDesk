"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  PlusCircle,
  PackageCheck,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface TopNavProps {
  onOpenMobileMenu: () => void;
}

export function TopNav({ onOpenMobileMenu }: TopNavProps) {
  const pathname = usePathname();

  const getSectionTitle = () => {
    if (pathname === "/") return "Overview";
    if (pathname === "/requests") return "Active Requests";
    if (pathname === "/requests/new") return "Intake Form";
    if (pathname.startsWith("/requests/")) return "Request Dossier";
    return "Operations Desk";
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 sm:px-6">
      {/* Left: Mobile trigger & breadcrumb path */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 lg:hidden">
            <PackageCheck className="h-4 w-4 text-slate-900" />
            <span className="text-xs font-bold text-slate-900">ReturnDesk</span>
            <span className="text-slate-300">/</span>
          </div>
          <span className="text-xs font-semibold text-slate-800">
            {getSectionTitle()}
          </span>
        </div>
      </div>

      {/* Right: Quick actions */}
      <div className="flex items-center gap-2.5">
        <Link
          href="/requests"
          className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition-colors"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search Desk</span>
        </Link>

        <Link href="/requests/new">
          <Button
            variant="primary"
            size="xs"
            className="sm:h-8 sm:px-3 text-xs"
            icon={<PlusCircle className="h-3.5 w-3.5" />}
          >
            New Request
          </Button>
        </Link>
      </div>
    </header>
  );
}
