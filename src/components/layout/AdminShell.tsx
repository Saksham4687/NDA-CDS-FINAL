"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  BrainCircuit,
  ClipboardCheck,
  ExternalLink,
  FileQuestion,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { NdacdsLogo } from "@/components/brand/NdacdsLogo";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";

const adminNavItems = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Manage Students", href: "/admin/students", icon: Users },
  { label: "Manage Subjects", href: "/admin/subjects", icon: BookOpen },
  { label: "Manage Questions", href: "/admin/questions", icon: FileQuestion },
  { label: "AI Question Generator", href: "/admin/ai-generator", icon: BrainCircuit },
  { label: "Published Mock Tests", href: "/admin/tests", icon: ClipboardCheck },
  { label: "Test Results", href: "/admin/results", icon: Award },
  { label: "Leaderboard", href: "/admin/leaderboard", icon: Trophy },
  { label: "News & Updates", href: "/admin/news", icon: Megaphone },
  { label: "PYQ Link Settings", href: "/admin/pyq", icon: ExternalLink },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

export function AdminShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore if env not set
    }
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/admin/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-[#E8E3EC] bg-white">
      <div className="overflow-y-auto">
        <div className="flex h-16 items-center justify-between border-b border-[#E8E3EC] px-5">
          <Link href="/admin/dashboard">
            <NdacdsLogo />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-[#77717F] hover:bg-[#F4EFFA] lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-3 mt-4 rounded-xl border border-[#E8E3EC] bg-[#F4EFFA] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8064A2]">
            Administrator
          </p>
          <p className="truncate text-sm font-semibold text-[#44345D]">
            {profile.full_name}
          </p>
        </div>

        <nav className="mt-3 space-y-1 px-3 pb-4">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#EDE4F7] text-[#44345D]"
                    : "text-[#77717F] hover:bg-[#F4EFFA] hover:text-[#44345D]"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-[#8064A2]" : "text-[#77717F]"
                  )}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E8E3EC] p-3">
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#44345D] hover:bg-[#F4EFFA] disabled:opacity-50"
        >
          <LogOut className="h-4 w-4 text-[#8064A2]" />
          {loggingOut ? "Logging out..." : "Logout"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F6F8]">
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto xl:w-72">
        {sidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#44345D]/35 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto shadow-elevated">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0 overflow-x-clip">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E8E3EC] bg-white/95 px-3 backdrop-blur-sm sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#44345D] hover:bg-[#F4EFFA] active:bg-[#EDE4F7]"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-[#44345D]">NDACDS Admin</span>
          <div className="w-10" />
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-3.5 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
