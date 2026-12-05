import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { sanitizeText, validateSafeHttpUrl } from "@/lib/security";

const UpdateProfileSchema = z.object({
  full_name: z.string().min(2).max(120),
  mobile_number: z.string().max(20).optional().nullable(),
  prn_roll_number: z.string().max(60).optional().nullable(),
  college_department: z.string().max(150).optional().nullable(),
  academic_year: z.string().max(60).optional().nullable(),
  profile_photo_url: z.string().optional().nullable(),
});

export async function GET() {
  const { profile, error } = await requireApiUser();
  if (error) return error;
  return NextResponse.json({ profile });
}

export async function PATCH(request: Request) {
  const { profile, error } = await requireApiUser();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile data." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const cleanPrn = parsed.data.prn_roll_number
    ? sanitizeText(parsed.data.prn_roll_number, 60)
    : null;

  if (cleanPrn) {
    const { data: existing } = await admin
      .from("profiles")
      .select("id")
      .eq("prn_roll_number", cleanPrn)
      .neq("id", profile.id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "This PRN / Roll Number is already registered to another student." },
        { status: 409 }
      );
    }
  }

  const { data: updated, error: updateError } = await admin
    .from("profiles")
    .update({
      full_name: sanitizeText(parsed.data.full_name, 120),
      mobile_number: parsed.data.mobile_number
        ? sanitizeText(parsed.data.mobile_number, 20)
        : null,
      prn_roll_number: cleanPrn,
      college_department: parsed.data.college_department
        ? sanitizeText(parsed.data.college_department, 150)
        : null,
      academic_year: parsed.data.academic_year
        ? sanitizeText(parsed.data.academic_year, 60)
        : null,
      profile_photo_url: validateSafeHttpUrl(parsed.data.profile_photo_url),
    })
    .eq("id", profile.id)
    .select()
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  return NextResponse.json({ profile: updated });
}
