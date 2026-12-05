import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { verifyLocalUserCredentials } from "@/lib/db/local-sqlite";
import { LOCAL_SESSION_COOKIE, signLocalSessionToken } from "@/lib/local-auth";
import {
  checkRateLimit,
  clearFailureAttempts,
  getClientIp,
  getFailureLockout,
  recordFailureAttempt,
} from "@/lib/rate-limit";

const MAX_ADMIN_FAILURES = 5;
const ADMIN_LOCKOUT_MS = 5 * 60_000;

const LoginSchema = z.object({
  email: z.string().email("Valid email address is required."),
  password: z.string().min(1, "Password is required."),
  portal: z.enum(["student", "admin"]).default("student"),
  session_mode: z.enum(["strict", "standard"]).optional().default("standard"),
  security_pin: z.string().optional().default(""),
});

function verifySecurityPin(expectedPin: string, providedPin: string): boolean {
  const a = crypto.createHash("sha256").update(expectedPin.trim()).digest();
  const b = crypto.createHash("sha256").update(providedPin.trim()).digest();
  return crypto.timingSafeEqual(a, b);
}

function recordAdminFailureResponse(
  failKey: string,
  baseError: string,
  status = 401
) {
  const failState = recordFailureAttempt(failKey, MAX_ADMIN_FAILURES, ADMIN_LOCKOUT_MS);
  if (failState.locked) {
    return NextResponse.json(
      {
        error: `Too many failed admin attempts. Login locked for ${failState.retryAfterSeconds}s.`,
        lockedOut: true,
        retryAfterSeconds: failState.retryAfterSeconds,
        remainingAttempts: 0,
      },
      { status: 429 }
    );
  }
  return NextResponse.json(
    {
      error: `${baseError} (${failState.remainingAttempts} attempt${failState.remainingAttempts === 1 ? "" : "s"} remaining before 5-min lockout.)`,
      lockedOut: false,
      retryAfterSeconds: 0,
      remainingAttempts: failState.remainingAttempts,
    },
    { status }
  );
}

/**
 * Exposes public admin security policy status (lockout state & whether ADMIN_SECURITY_PIN is enabled).
 */
export async function GET(request: Request) {
  const ip = getClientIp(request);
  const lockout = getFailureLockout(`admin-fail:${ip}`, MAX_ADMIN_FAILURES, ADMIN_LOCKOUT_MS);

  return NextResponse.json({
    securityPinRequired: Boolean(process.env.ADMIN_SECURITY_PIN?.trim()),
    maxFailedAttempts: MAX_ADMIN_FAILURES,
    lockoutMinutes: Math.round(ADMIN_LOCKOUT_MS / 60_000),
    lockedOut: lockout.locked,
    retryAfterSeconds: lockout.retryAfterSeconds,
    remainingAttempts: lockout.remainingAttempts,
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`login:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Retry in ${limit.resetAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid login fields." },
      { status: 400 }
    );
  }

  const { email, password, portal, session_mode, security_pin } = parsed.data;
  const adminFailKey = `admin-fail:${ip}`;

  if (portal === "admin") {
    const lockout = getFailureLockout(adminFailKey, MAX_ADMIN_FAILURES, ADMIN_LOCKOUT_MS);
    if (lockout.locked) {
      return NextResponse.json(
        {
          error: `Admin login temporarily locked for security. Retry in ${lockout.retryAfterSeconds}s.`,
          lockedOut: true,
          retryAfterSeconds: lockout.retryAfterSeconds,
          remainingAttempts: 0,
        },
        { status: 429 }
      );
    }

    const expectedPin = process.env.ADMIN_SECURITY_PIN?.trim();
    if (expectedPin && !verifySecurityPin(expectedPin, security_pin)) {
      return recordAdminFailureResponse(
        adminFailKey,
        "Invalid Administrator Security PIN.",
        403
      );
    }
  }

  const ttlSeconds =
    portal === "admin" && session_mode === "strict"
      ? 2 * 60 * 60
      : 7 * 24 * 60 * 60;

  // Supabase Auth mode
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      if (portal === "admin") {
        return recordAdminFailureResponse(
          adminFailKey,
          error?.message || "Invalid email or password.",
          401
        );
      }
      return NextResponse.json(
        { error: error?.message || "Invalid email or password." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, is_active")
      .eq("id", data.user.id)
      .single();

    if (!profile || !profile.is_active) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Your account is deactivated. Contact the NDACDS administrator." },
        { status: 403 }
      );
    }

    if (portal === "admin" && profile.role !== "admin") {
      await supabase.auth.signOut();
      return recordAdminFailureResponse(
        adminFailKey,
        "Unauthorized: This account does not have administrator access.",
        403
      );
    }

    if (portal === "admin") clearFailureAttempts(adminFailKey);

    return NextResponse.json({
      ok: true,
      role: profile.role,
    });
  }

  // Local SQLite Auth mode
  const result = verifyLocalUserCredentials(email, password);
  if (!result.user) {
    if (portal === "admin") {
      return recordAdminFailureResponse(
        adminFailKey,
        result.error || "Invalid email or password.",
        401
      );
    }
    return NextResponse.json(
      { error: result.error || "Invalid email or password." },
      { status: 401 }
    );
  }

  if (!result.user.is_active) {
    return NextResponse.json(
      { error: "Your account is deactivated. Contact the NDACDS administrator." },
      { status: 403 }
    );
  }

  if (portal === "admin" && result.user.role !== "admin") {
    return recordAdminFailureResponse(
      adminFailKey,
      "Unauthorized: This account does not have administrator access.",
      403
    );
  }

  if (portal === "admin") clearFailureAttempts(adminFailKey);

  const token = signLocalSessionToken(
    {
      userId: result.user.id,
      role: result.user.role,
    },
    ttlSeconds
  );

  const res = NextResponse.json({
    ok: true,
    role: result.user.role,
    sessionTtlSeconds: ttlSeconds,
  });

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://");

  res.cookies.set(LOCAL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: ttlSeconds,
    secure: isHttps,
  });

  return res;
}
