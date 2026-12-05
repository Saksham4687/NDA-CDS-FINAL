"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Show, UserButton } from "@clerk/nextjs";
import { Menu, X } from "lucide-react";
import { NdacdsLogo } from "@/components/brand/NdacdsLogo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navLinks = [
  { label: "Home", href: "/" },
  { label: "About", href: "/#about" },
  { label: "Latest Updates", href: "/updates" },
  { label: "Practice Tests", href: "/practice" },
  { label: "PYQ", href: "/pyq" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E3EC] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <Link href="/" className="min-w-0 shrink-0 focus:outline-none">
          <NdacdsLogo />
        </Link>

        {/* Laptop & Desktop Horizontal Nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navLinks.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : !item.href.includes("#") && pathname.startsWith(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[#EDE4F7] text-[#44345D]"
                    : "text-[#77717F] hover:bg-[#F4EFFA] hover:text-[#44345D]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden items-center gap-2 lg:flex">
          <Suspense>
            <Show when="signed-out">
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/login">Admin Login</Link>
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link href="/register">Register</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/login">Student Login</Link>
              </Button>
            </Show>
            <Show when="signed-in">
              <Button asChild variant="outline" size="sm">
                <Link href="/student/dashboard">Student Dashboard</Link>
              </Button>
              <UserButton />
            </Show>
          </Suspense>
        </div>

        {/* Tablet quick action + Hamburger toggle (< 1024px) */}
        <div className="flex items-center gap-2 lg:hidden">
          <Suspense>
            <Show when="signed-out">
              <Button asChild variant="secondary" size="sm" className="hidden sm:inline-flex">
                <Link href="/register">Register</Link>
              </Button>
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/login">Student Login</Link>
              </Button>
            </Show>
            <Show when="signed-in">
              <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
                <Link href="/student/dashboard">Dashboard</Link>
              </Button>
              <UserButton />
            </Show>
          </Suspense>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#44345D] transition-colors hover:bg-[#F4EFFA] active:bg-[#EDE4F7]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E8E3EC] bg-white px-4 pb-5 pt-3 shadow-card lg:hidden">
          <div className="flex flex-col space-y-1">
            {navLinks.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : !item.href.includes("#") && pathname.startsWith(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-lg px-3.5 py-3 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-[#EDE4F7] text-[#44345D]"
                      : "text-[#44345D] hover:bg-[#F4EFFA]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Suspense>
              <Show when="signed-out">
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#E8E3EC] pt-3 min-[380px]:grid-cols-2">
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/admin/login" onClick={() => setMobileOpen(false)}>
                      Admin Login
                    </Link>
                  </Button>
                  <Button asChild className="w-full">
                    <Link href="/login" onClick={() => setMobileOpen(false)}>
                      Student Login
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="secondary"
                    className="w-full min-[380px]:col-span-2"
                  >
                    <Link href="/register" onClick={() => setMobileOpen(false)}>
                      New Student Register
                    </Link>
                  </Button>
                </div>
              </Show>
              <Show when="signed-in">
                <div className="mt-3 border-t border-[#E8E3EC] pt-3">
                  <Button asChild className="w-full">
                    <Link href="/student/dashboard" onClick={() => setMobileOpen(false)}>
                      Go to Student Dashboard
                    </Link>
                  </Button>
                </div>
              </Show>
            </Suspense>
          </div>
        </div>
      )}
    </header>
  );
}
