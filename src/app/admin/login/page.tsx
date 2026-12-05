"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { NdacdsLogo } from "@/components/brand/NdacdsLogo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

interface SecurityStatus {
  securityPinRequired: boolean;
  maxFailedAttempts: number;
  lockoutMinutes: number;
  lockedOut: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
}

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlErr = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [highSecuritySession, setHighSecuritySession] = useState(true);
  const [securityPin, setSecurityPin] = useState("");
  const [showPinField, setShowPinField] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    urlErr === "unauthorized"
      ? "Access denied: Administrator privileges are required."
      : null
  );
  const [securityStatus, setSecurityStatus] = useState<SecurityStatus>({
    securityPinRequired: false,
    maxFailedAttempts: 5,
    lockoutMinutes: 5,
    lockedOut: false,
    retryAfterSeconds: 0,
    remainingAttempts: 5,
  });

  useEffect(() => {
    let active = true;
    fetch("/api/auth/login")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SecurityStatus | null) => {
        if (!active || !data) return;
        setSecurityStatus(data);
        if (data.securityPinRequired) {
          setShowPinField(true);
        }
      })
      .catch(() => {
        // Ignore transient status fetch issues
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!securityStatus.lockedOut || securityStatus.retryAfterSeconds <= 0) return;
    const timer = setInterval(() => {
      setSecurityStatus((prev) => {
        if (prev.retryAfterSeconds <= 1) {
          return {
            ...prev,
            lockedOut: false,
            retryAfterSeconds: 0,
            remainingAttempts: prev.maxFailedAttempts,
          };
        }
        return { ...prev, retryAfterSeconds: prev.retryAfterSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [securityStatus.lockedOut, securityStatus.retryAfterSeconds]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (securityStatus.lockedOut) return;

    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          portal: "admin",
          session_mode: highSecuritySession ? "strict" : "standard",
          security_pin: securityPin.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (typeof json.remainingAttempts === "number" || json.lockedOut) {
          setSecurityStatus((prev) => ({
            ...prev,
            lockedOut: Boolean(json.lockedOut),
            retryAfterSeconds: Number(json.retryAfterSeconds || 0),
            remainingAttempts:
              typeof json.remainingAttempts === "number"
                ? json.remainingAttempts
                : prev.remainingAttempts,
          }));
        }
        setErrorMsg(json.error || "Invalid administrator credentials.");
        setLoading(false);
        return;
      }

      router.push("/admin/dashboard");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Authentication service is unavailable."
      );
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md border-[#E8E3EC] bg-[#F4EFFA] shadow-elevated">
      <CardHeader className="p-5 pb-3 text-center">
        <div className="mx-auto mb-2 flex items-center justify-center rounded-xl border border-[#E8E3EC] bg-white px-4 py-2">
          <NdacdsLogo showTagline />
        </div>
        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#EDE4F7] px-3 py-1 text-xs font-semibold text-[#44345D]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#8064A2]" />
          Restricted Administrator Access
        </div>
        <CardTitle className="mt-1.5 text-xl">Admin Login</CardTitle>
        <CardDescription className="text-xs">
          Authorized NDACDS administrators only. Credential updates require active
          admin sign-in inside Settings.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-xl border border-[#E8E3EC] bg-white p-5 sm:p-6"
        >
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-[#D9A441]/50 bg-[#D9A441]/10 px-3.5 py-2.5 text-xs sm:text-sm text-[#44345D]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D9A441]" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="admin-email">Administrator Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#77717F]" />
              <Input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@ndacds.com"
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="admin-password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#77717F]" />
              <Input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pl-9 pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-2.5 rounded p-0.5 text-[#77717F] hover:text-[#44345D]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {showPinField && (
            <div className="space-y-1">
              <Label htmlFor="admin-security-pin">
                Admin Security PIN {securityStatus.securityPinRequired ? "*" : "(Optional)"}
              </Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#77717F]" />
                <Input
                  id="admin-security-pin"
                  type="password"
                  required={securityStatus.securityPinRequired}
                  autoComplete="one-time-code"
                  value={securityPin}
                  onChange={(e) => setSecurityPin(e.target.value)}
                  placeholder="Enter security PIN"
                  className="pl-9"
                />
              </div>
            </div>
          )}

          {/* Security Options */}
          <div className="space-y-2 rounded-lg border border-[#E8E3EC] bg-[#F7F6F8] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#44345D]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#6D9B79]" />
                Login Security Shield
              </span>
              {securityStatus.lockedOut ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D9A441]/15 px-2 py-0.5 font-semibold text-[#44345D]">
                  <Clock className="h-3 w-3 text-[#D9A441]" />
                  Locked ({securityStatus.retryAfterSeconds}s)
                </span>
              ) : (
                <span className="text-[11px] font-medium text-[#77717F]">
                  {securityStatus.remainingAttempts}/{securityStatus.maxFailedAttempts} attempts left
                </span>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#44345D]">
              <input
                type="checkbox"
                checked={highSecuritySession}
                onChange={(e) => setHighSecuritySession(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#E8E3EC] accent-[#8064A2]"
              />
              <span>High-security session (auto-expire after 2 hours)</span>
            </label>

            {!securityStatus.securityPinRequired && (
              <div className="flex items-center justify-between text-[11px] text-[#77717F]">
                <span>5-attempt brute-force lockout active</span>
                <button
                  type="button"
                  onClick={() => setShowPinField((prev) => !prev)}
                  className="font-semibold text-[#8064A2] hover:underline"
                >
                  {showPinField ? "Hide Security PIN" : "+ Security PIN"}
                </button>
              </div>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={loading || securityStatus.lockedOut}
          >
            {securityStatus.lockedOut
              ? `Locked (${securityStatus.retryAfterSeconds}s)`
              : loading
                ? "Verifying..."
                : "Sign In to Admin Panel"}
          </Button>

          <div className="pt-0.5 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77717F] hover:text-[#44345D]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to NDACDS Home
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F6F8] px-4 py-6">
      <Suspense fallback={<div className="text-sm text-[#77717F]">Loading...</div>}>
        <AdminLoginForm />
      </Suspense>
    </div>
  );
}
