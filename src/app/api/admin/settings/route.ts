import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { getAiKeyStatus } from "@/lib/supabase/config";
import { sanitizeText, validateSafeHttpUrl } from "@/lib/security";

const SettingsPatchSchema = z.object({
  allow_student_registration: z.boolean().optional(),
  pyq_redirect_url: z.string().url().optional(),
  pyq_title: z.string().min(2).max(160).optional(),
  pyq_description: z.string().max(400).optional(),
  show_roll_number_on_leaderboard: z.boolean().optional(),
  show_full_name_on_leaderboard: z.boolean().optional(),
  default_positive_marks: z.number().positive().max(100).optional(),
  default_negative_marks: z.number().min(0).max(100).optional(),
  ai_provider: z.enum(["groq", "gemini"]).optional(),
  maintenance_mode: z.boolean().optional(),
});

export async function GET() {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const admin = createAdminClient();
  const { data: settings } = await admin
    .from("admin_settings")
    .select("*")
    .eq("id", 1)
    .single();

  return NextResponse.json({
    settings,
    aiKeys: getAiKeyStatus(),
  });
}

export async function PATCH(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = SettingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings payload." },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.pyq_redirect_url !== undefined) {
    const safeUrl = validateSafeHttpUrl(parsed.data.pyq_redirect_url);
    if (!safeUrl) {
      return NextResponse.json({ error: "Invalid PYQ URL." }, { status: 400 });
    }
    updates.pyq_redirect_url = safeUrl;
  }
  if (parsed.data.pyq_title !== undefined) {
    updates.pyq_title = sanitizeText(parsed.data.pyq_title, 160);
  }
  if (parsed.data.pyq_description !== undefined) {
    updates.pyq_description = sanitizeText(parsed.data.pyq_description, 400);
  }

  const admin = createAdminClient();
  const { data, error: dbErr } = await admin
    .from("admin_settings")
    .upsert({ id: 1, ...updates }, { onConflict: "id" })
    .select()
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({
    settings: data,
    aiKeys: getAiKeyStatus(),
  });
}
