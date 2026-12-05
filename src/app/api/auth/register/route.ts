import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizeText, validateSafeHttpUrl } from "@/lib/security";

const RegisterSchema = z.object({
  full_name: z.string().min(2, "Full name is required").max(120),
  email: z.string().email("Valid email address is required").max(160),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  mobile_number: z.string().min(7, "Valid mobile number is required").max(20),
  department: z.enum(["NDA", "CDS", "AFCAT", "CAPF", "SSB", "ICG"], {
    message: "Please select a valid department.",
  }),
  profile_photo_url: z.string().optional().nullable(),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many registration attempts. Retry in ${limit.resetAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid registration fields." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  const { data: settings } = await admin
    .from("admin_settings")
    .select("allow_student_registration")
    .eq("id", 1)
    .single();

  if (settings && !settings.allow_student_registration) {
    return NextResponse.json(
      { error: "New student registration is currently disabled by the administrator." },
      { status: 403 }
    );
  }

  const cleanEmail = parsed.data.email.trim().toLowerCase();
  const cleanName = sanitizeText(parsed.data.full_name, 120);
  const safePhoto = validateSafeHttpUrl(parsed.data.profile_photo_url);

  // Prevent duplicate registration before calling Clerk Backend API
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .ilike("email", cleanEmail)
    .maybeSingle();

  if (existingProfile) {
    return NextResponse.json(
      { error: "A student with this email address is already registered. Please sign in." },
      { status: 400 }
    );
  }

  // Create student account in Clerk via Backend API (https://api.clerk.com) when configured
  const clerkSecret = process.env.CLERK_SECRET_KEY?.trim();
  let clerkUserId: string | null = null;

  if (clerkSecret) {
    const nameParts = cleanName.split(/\s+/);
    const firstName = nameParts[0] || "Student";
    const lastName = nameParts.slice(1).join(" ") || undefined;

    const clerkRes = await fetch("https://api.clerk.com/v1/users", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${clerkSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email_address: [cleanEmail],
        password: parsed.data.password,
        first_name: firstName,
        ...(lastName ? { last_name: lastName } : {}),
        public_metadata: {
          role: "student",
          department: parsed.data.department,
        },
      }),
    });

    const clerkData = await clerkRes.json().catch(() => null);
    if (!clerkRes.ok || !clerkData?.id) {
      const msg =
        clerkData?.errors?.[0]?.long_message ||
        clerkData?.errors?.[0]?.message ||
        "Could not create Clerk student account.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    clerkUserId = clerkData.id as string;
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: cleanEmail,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: {
      full_name: cleanName,
      mobile_number: sanitizeText(parsed.data.mobile_number, 20),
      college_department: parsed.data.department,
      profile_photo_url: safePhoto,
    },
  });

  if (createError || !created.user) {
    if (clerkSecret && clerkUserId) {
      await fetch(`https://api.clerk.com/v1/users/${clerkUserId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${clerkSecret}` },
      }).catch(() => {});
    }
    return NextResponse.json(
      { error: createError?.message || "Failed to register student account." },
      { status: 400 }
    );
  }

  // Link external_id in Clerk to NDACDS profile UUID
  if (clerkSecret && clerkUserId) {
    await fetch(`https://api.clerk.com/v1/users/${clerkUserId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${clerkSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ external_id: created.user.id }),
    }).catch(() => {});
  }

  await admin.from("profiles").upsert(
    {
      id: created.user.id,
      role: "student",
      full_name: cleanName,
      email: cleanEmail,
      mobile_number: sanitizeText(parsed.data.mobile_number, 20),
      prn_roll_number: null,
      college_department: parsed.data.department,
      academic_year: null,
      profile_photo_url: safePhoto,
      clerk_user_id: clerkUserId,
      is_active: true,
    },
    { onConflict: "id" }
  );

  return NextResponse.json({
    ok: true,
    message: "Registration successful. Please sign in on Student Login.",
  });
}
