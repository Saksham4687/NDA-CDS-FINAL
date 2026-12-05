import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { getLocalSessionFromCookies } from "@/lib/local-auth";
import type { Profile } from "@/types/database";

function isClerkConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() &&
      process.env.CLERK_SECRET_KEY?.trim()
  );
}

async function resolveClerkStudentProfile(): Promise<Profile | null> {
  if (!isClerkConfigured()) return null;

  let userId: string | null = null;
  try {
    const session = await auth();
    userId = session.userId;
  } catch {
    return null;
  }

  if (!userId) return null;

  const admin = createAdminClient();

  // 1. Fast lookup by stored clerk_user_id
  const { data: linked } = await admin
    .from("profiles")
    .select("*")
    .eq("clerk_user_id", userId)
    .maybeSingle();
  if (linked) {
    return linked as Profile;
  }

  // 2. Fetch user details from Clerk Backend API (https://api.clerk.com)
  const clerkUser = await currentUser().catch(() => null);
  if (!clerkUser) return null;

  const primaryEmailObj =
    clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId) ||
    clerkUser.emailAddresses[0];
  const email = primaryEmailObj?.emailAddress?.trim().toLowerCase();
  if (!email) return null;

  const fullName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
    clerkUser.username ||
    email.split("@")[0];

  // 3. Link existing student profile with matching email so history & photos stay intact
  const { data: existingByEmail } = await admin
    .from("profiles")
    .select("*")
    .ilike("email", email)
    .maybeSingle();

  if (existingByEmail) {
    const updates: Record<string, unknown> = { clerk_user_id: userId };
    if (!existingByEmail.profile_photo_url && clerkUser.imageUrl) {
      updates.profile_photo_url = clerkUser.imageUrl;
    }
    const { data: updated } = await admin
      .from("profiles")
      .update(updates)
      .eq("id", existingByEmail.id)
      .select("*")
      .single();
    return (updated ?? existingByEmail) as Profile;
  }

  // 4. Create new NDACDS student profile for fresh Clerk registrations
  const phoneObj =
    clerkUser.phoneNumbers.find((p) => p.id === clerkUser.primaryPhoneNumberId) ||
    clerkUser.phoneNumbers[0];

  const { data: created, error: createErr } = await admin
    .from("profiles")
    .insert({
      id: crypto.randomUUID(),
      role: "student",
      full_name: fullName,
      email,
      mobile_number: phoneObj?.phoneNumber || null,
      prn_roll_number: null,
      college_department: "NDA",
      academic_year: null,
      profile_photo_url: clerkUser.imageUrl || null,
      clerk_user_id: userId,
      is_active: true,
    })
    .select("*")
    .single();

  if (createErr || !created) return null;
  return created as Profile;
}

export async function getCurrentProfile(): Promise<Profile | null> {
  // Prefer Clerk session for Student Portal authentication
  const clerkProfile = await resolveClerkStudentProfile();
  if (clerkProfile) {
    return clerkProfile;
  }

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) return null;

    const reader = isServiceRoleConfigured() ? createAdminClient() : supabase;
    const { data: profile, error } = await reader
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (error || !profile) return null;
    return profile as Profile;
  }

  // Local SQLite session mode (Admin login & legacy session fallback)
  const session = await getLocalSessionFromCookies();
  if (!session) return null;

  const localAdmin = createAdminClient();
  const { data: profile, error } = await localAdmin
    .from("profiles")
    .select("*")
    .eq("id", session.userId)
    .single();

  if (error || !profile) return null;
  return profile as Profile;
}

export async function requireStudent(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  if (!profile.is_active) {
    redirect("/login?error=inactive");
  }
  if (profile.role === "admin") {
    redirect("/admin/dashboard");
  }
  return profile;
}

export async function requireAdmin(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/admin/login");
  }
  if (profile.role !== "admin" || !profile.is_active) {
    redirect("/admin/login?error=unauthorized");
  }
  return profile;
}

export async function requireApiUser(): Promise<
  { profile: Profile; error: null } | { profile: null; error: NextResponse }
> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return {
      profile: null,
      error: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (!profile.is_active) {
    return {
      profile: null,
      error: NextResponse.json(
        { error: "Your account has been deactivated by an administrator." },
        { status: 403 }
      ),
    };
  }
  return { profile, error: null };
}

export async function requireApiAdmin(): Promise<
  { profile: Profile; error: null } | { profile: null; error: NextResponse }
> {
  const result = await requireApiUser();
  if (result.error) return result;

  if (result.profile.role !== "admin") {
    return {
      profile: null,
      error: NextResponse.json(
        { error: "Forbidden: Administrator privileges required." },
        { status: 403 }
      ),
    };
  }
  return { profile: result.profile, error: null };
}
