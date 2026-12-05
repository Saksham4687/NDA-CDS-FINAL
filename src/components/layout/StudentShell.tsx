"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BookOpenCheck,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Trophy,
  UserCircle2,
  X,
} from "lucide-react";
import { NdacdsLogo } from "@/components/brand/NdacdsLogo";
import { Show, UserButton, useClerk } from "@clerk/nextjs";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

const studentNav = [
  { label: "Dashboard", href: "/student/dashboard", icon: LayoutDashboard },
  { label: "Practice & Mock Tests", href: "/student/practice", icon: BookOpenCheck },
  { label: "My Results", href: "/student/results", icon: Award },
  { label: "Leaderboard", href: "/student/leaderboard", icon: Trophy },
  { label: "Profile", href: "/student/profile", icon: UserCircle2 },
];

export function StudentShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useClerk();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Exam interface is distraction-free without navigation sidebar
  if (pathname.startsWith("/student/exam/")) {
    return <>{children}</>;
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await signOut();
    } catch {
      // Ignore if signed in via legacy local session
    }
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore if env not set
    }
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#E8E3EC]">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-[#E8E3EC] px-5">
          <Link href="/">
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

        <div className="mx-3 mt-4 flex items-center gap-3 rounded-xl border border-[#E8E3EC] bg-[#F4EFFA] p-3.5">
          {profile.profile_photo_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={profile.profile_photo_url}
              alt={profile.full_name}
              className="h-10 w-10 shrink-0 rounded-full border border-[#E8E3EC] bg-white object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8E3EC] bg-white text-sm font-bold text-[#8064A2]">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#44345D]">
              {profile.full_name}
            </p>
            <p className="truncate text-xs text-[#77717F]">
              {profile.college_department
                ? `${profile.college_department} · ${profile.email}`
                : profile.email}
            </p>
          </div>
          <Show when="signed-in">
            <UserButton />
          </Show>
        </div>

        <nav className="mt-4 space-y-1 px-3">
          {studentNav.map((item) => {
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

          <Link
            href="/pyq"
            className="flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#77717F] hover:bg-[#F4EFFA] hover:text-[#44345D]"
          >
            <span className="flex items-center gap-3">
              <ExternalLink className="h-4 w-4 text-[#77717F]" />
              PYQ Archive
            </span>
          </Link>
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
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto xl:w-72">
        {sidebarContent}
      </aside>

      {/* Mobile & Tablet Sidebar */}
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

      {/* Main Content */}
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
          <Link href="/student/dashboard">
            <NdacdsLogo compact />
          </Link>
          <Link
            href="/student/profile"
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#E8E3EC] bg-[#F4EFFA] text-xs font-bold text-[#8064A2]"
            aria-label="Student Profile"
          >
            {profile.profile_photo_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={profile.profile_photo_url}
                alt={profile.full_name}
                className="h-full w-full object-cover"
              />
            ) : (
              profile.full_name.charAt(0).toUpperCase()
            )}
          </Link>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-3.5 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
