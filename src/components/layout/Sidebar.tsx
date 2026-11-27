"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Inbox,
  LayoutDashboard,
  PackageCheck,
  PlusCircle,
  FileQuestion,
  Clock,
  CheckCircle2,
  XCircle,
  ShieldCheck,
} from "lucide-react";

const MAIN_NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/requests", label: "Return Requests", icon: Inbox, exact: false },
  { href: "/requests/new", label: "New Request", icon: PlusCircle, exact: true },
];

const QUICK_FILTERS = [
  { status: "OPEN", href: "/requests?status=OPEN", label: "Open Queue", icon: FileQuestion, color: "text-blue-600" },
  { status: "IN_REVIEW", href: "/requests?status=IN_REVIEW", label: "In Review", icon: Clock, color: "text-amber-600" },
  { status: "APPROVED", href: "/requests?status=APPROVED", label: "Approved", icon: CheckCircle2, color: "text-emerald-600" },
  { status: "REJECTED", href: "/requests?status=REJECTED", label: "Rejected", icon: XCircle, color: "text-rose-600" },
];

// Inner component that uses useSearchParams — must be wrapped in Suspense
// so that the parent (Sidebar) can be statically prerendered (e.g. /_not-found).
function SidebarNav({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentStatus = searchParams.get("status") ?? "";

  const isActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    if (href === "/requests") {
      return (
        pathname === "/requests" ||
        (pathname.startsWith("/requests/") && pathname !== "/requests/new")
      );
    }
    return pathname.startsWith(href);
  };

  const isFilterActive = (filterStatus: string) =>
    pathname === "/requests" && currentStatus === filterStatus;

  return (
    <div>
      {/* Primary Navigation */}
      <div className="p-3 space-y-6">
        <div>
          <div className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Main Navigation
          </div>
          <nav className="space-y-0.5" aria-label="Primary navigation">
            {MAIN_NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white shadow-2xs font-semibold"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Quick Status Views */}
        <div>
          <div className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Queue Shortcuts
          </div>
          <nav className="space-y-0.5" aria-label="Status Quick Filters">
            {QUICK_FILTERS.map((item) => {
              const Icon = item.icon;
              const active = isFilterActive(item.status);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs transition-colors ${
                    active
                      ? "bg-slate-100 text-slate-900 font-medium"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${item.color}`} />
                  <span>{item.label}</span>
                  {active && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-slate-500" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({ onClose }: { onClose?: () => void }) {
  return (
    <div className="flex h-full flex-col justify-between bg-white select-none">
      <div>
        {/* Brand Header */}
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
            <PackageCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight text-slate-900">
                ReturnDesk
              </span>
              <span className="rounded bg-slate-100 px-1 py-0.2 text-[10px] font-semibold text-slate-600">
                PRO
              </span>
            </div>
            <span className="block text-[11px] text-slate-400 truncate">
              Operations &amp; Disputes
            </span>
          </div>
        </div>

        {/* Navigation — SidebarNav uses useSearchParams, must be in Suspense */}
        <Suspense fallback={<div className="p-3 space-y-1" />}>
          <SidebarNav onClose={onClose} />
        </Suspense>
      </div>

      {/* Desk Status Footer */}
      <div className="border-t border-slate-200 p-4 space-y-3 bg-slate-50/50">
        <div className="flex items-center gap-2 text-xs text-slate-700">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
          <span className="font-medium">Desk Systems Operational</span>
        </div>
        <div className="flex items-start gap-2 text-[11px] text-slate-500 leading-normal">
          <ShieldCheck className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
          <span>Server-side verification active across all transitions.</span>
        </div>
      </div>
    </div>
  );
}
