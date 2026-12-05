"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SignIn } from "@clerk/nextjs";
import { ArrowRight, UserPlus } from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { NdacdsLogo } from "@/components/brand/NdacdsLogo";
import { Button } from "@/components/ui/button";

function StudentClerkSignIn() {
  const searchParams = useSearchParams();
  const nextRaw = searchParams.get("next") || searchParams.get("redirect_url") || "";
  const urlError = searchParams.get("error");
  const registered = searchParams.get("registered") === "1";
  const safeRedirect = nextRaw.startsWith("/student") ? nextRaw : "/student/dashboard";

  return (
    <div className="flex w-full max-w-md flex-col items-center space-y-3">
      <div className="flex w-full items-center gap-3 rounded-2xl border border-[#E8E3EC] bg-[#F4EFFA] px-4 py-3 shadow-card">
        <NdacdsLogo compact className="shrink-0" />
        <div className="min-w-0 text-left">
          <h1 className="text-base font-bold text-[#44345D] sm:text-lg">
            NDACDS Student Portal
          </h1>
          <p className="text-xs text-[#77717F]">
            {safeRedirect.includes("testId=")
              ? "Sign in with your student account to start your selected mock test."
              : "New students register first, then sign in below."}
          </p>
        </div>
      </div>

      {registered && (
        <div className="w-full rounded-xl border border-[#6D9B79]/50 bg-[#6D9B79]/10 px-3.5 py-2.5 text-xs font-medium text-[#44345D] sm:text-sm">
          Registration completed! Sign in below with your registered email and password.
        </div>
      )}

      {urlError === "inactive" && (
        <div className="w-full rounded-xl border border-[#D9A441]/50 bg-[#D9A441]/10 px-3.5 py-2.5 text-xs text-[#44345D] sm:text-sm">
          Your student account is currently deactivated. Please contact the administrator.
        </div>
      )}

      <div className="flex w-full justify-center">
        <SignIn
          path="/login"
          routing="path"
          signUpUrl="/register"
          forceRedirectUrl={safeRedirect}
          fallbackRedirectUrl="/student/dashboard"
          appearance={{
            elements: {
              rootBox: "w-full",
              cardBox: "w-full shadow-elevated border border-[#E8E3EC]",
            },
          }}
        />
      </div>

      <div className="flex w-full flex-col items-center justify-between gap-2.5 rounded-xl border border-[#E8E3EC] bg-[#F4EFFA] px-4 py-2.5 text-center sm:flex-row sm:text-left">
        <div>
          <p className="text-xs font-semibold text-[#44345D] sm:text-sm">
            New to NDACDS?
          </p>
          <p className="text-[11px] text-[#77717F]">
            Register your student account first to log in.
          </p>
        </div>
        <Button asChild size="sm" variant="outline" className="bg-white shrink-0">
          <Link href="/register">
            <UserPlus className="h-3.5 w-3.5 text-[#8064A2]" />
            Register Now
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

export default function StudentLoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <PublicNavbar />
      <main className="flex flex-1 items-center justify-center px-3 py-4 sm:px-4 sm:py-6">
        <Suspense fallback={<div className="text-sm text-[#77717F]">Loading sign-in...</div>}>
          <StudentClerkSignIn />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
