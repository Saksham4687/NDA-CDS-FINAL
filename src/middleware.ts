import { clerkMiddleware } from "@clerk/nextjs/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const LOCAL_SESSION_COOKIE = "ndacds_session";

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

async function verifyLocalSessionEdge(
  token: string | undefined
): Promise<{ userId: string; role: "student" | "admin"; exp: number } | null> {
  if (!token) return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx === -1) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const secret =
    process.env.LOCAL_AUTH_SECRET ||
    process.env.GROQ_API_KEY ||
    "ndacds-local-dev-secret-rivexta-2026";

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = base64UrlToUint8Array(sig);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      new TextEncoder().encode(encoded)
    );
    if (!valid) return null;

    const payloadBytes = base64UrlToUint8Array(encoded);
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      userId: string;
      role: "student" | "admin";
      exp: number;
    };
    if (!parsed.userId || !parsed.role || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default clerkMiddleware(async (auth, request: NextRequest) => {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const pathname = request.nextUrl.pathname;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Check Clerk session (verified against https://up-moth-1688.clerk.accounts.dev/.well-known/jwks.json)
  let clerkUserId: string | null = null;
  try {
    const clerkAuth = await auth();
    clerkUserId = clerkAuth.userId;
  } catch {
    clerkUserId = null;
  }

  // Local SQLite / Admin session mode when Supabase env vars are not configured
  if (!url || !anonKey || url.includes("your-project-id")) {
    const token = request.cookies.get(LOCAL_SESSION_COOKIE)?.value;
    const localSession = await verifyLocalSessionEdge(token);

    if (pathname.startsWith("/student")) {
      if (!clerkUserId && !localSession) {
        const loginUrl = new URL("/login", request.url);
        const dest = `${pathname}${request.nextUrl.search || ""}`;
        loginUrl.searchParams.set("redirect_url", dest);
        return NextResponse.redirect(loginUrl);
      }
    }

    if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
      if (!localSession || localSession.role !== "admin") {
        return NextResponse.redirect(
          new URL("/admin/login?error=unauthorized", request.url)
        );
      }
    }

    return response;
  }

  // Supabase fallback mode (with Clerk student login supported)
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (pathname.startsWith("/student") && !clerkUserId && !user) {
    const loginUrl = new URL("/login", request.url);
    const dest = `${pathname}${request.nextUrl.search || ""}`;
    loginUrl.searchParams.set("redirect_url", dest);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/admin") && pathname !== "/admin/login" && !user) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  return response;
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
