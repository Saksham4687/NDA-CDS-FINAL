import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("admin_settings")
    .select(
      "allow_student_registration, pyq_redirect_url, pyq_title, pyq_description, maintenance_mode"
    )
    .eq("id", 1)
    .single();

  if (error || !data) {
    return NextResponse.json({
      allow_student_registration: true,
      pyq_redirect_url: "https://ndacds.com",
      pyq_title: "Previous Year Question Papers (PYQ)",
      pyq_description:
        "Access official NDA, CDS, AFCAT, CAPF, SSB & ICG previous year papers on ndacds.com",
      maintenance_mode: false,
    });
  }

  return NextResponse.json(data);
}
