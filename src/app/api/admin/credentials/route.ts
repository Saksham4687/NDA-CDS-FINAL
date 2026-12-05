import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { updateLocalAdminCredentials } from "@/lib/db/local-sqlite";
import { sanitizeText } from "@/lib/security";

const UpdateAdminCredentialsSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required."),
    full_name: z.string().min(2, "Display name must be at least 2 characters.").max(120),
    email: z.string().email("Valid email address is required.").max(160),
    new_password: z.string().optional().default(""),
    confirm_password: z.string().optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.new_password) {
      if (data.new_password.length < 8) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["new_password"],
          message: "New password must be at least 8 characters.",
        });
      }
      if (data.new_password !== data.confirm_password) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["confirm_password"],
          message: "New password and confirmation do not match.",
        });
      }
    }
  });

export async function GET() {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  return NextResponse.json({
    email: profile.email,
    full_name: profile.full_name,
  });
}

export async function PATCH(request: Request) {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = UpdateAdminCredentialsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid credential fields." },
      { status: 400 }
    );
  }

  const cleanName = sanitizeText(parsed.data.full_name, 120);
  const cleanEmail = parsed.data.email.trim().toLowerCase();
  const newPassword = parsed.data.new_password || undefined;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: profile.email,
      password: parsed.data.current_password,
    });
    if (verifyErr) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 403 }
      );
    }

    const admin = createAdminClient();
    const { error: authUpdErr } = await admin.auth.admin.updateUserById(profile.id, {
      email: cleanEmail,
      ...(newPassword ? { password: newPassword } : {}),
    });
    if (authUpdErr) {
      return NextResponse.json({ error: authUpdErr.message }, { status: 400 });
    }

    const { error: profErr } = await admin
      .from("profiles")
      .update({ full_name: cleanName, email: cleanEmail })
      .eq("id", profile.id);
    if (profErr) {
      return NextResponse.json({ error: profErr.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      email: cleanEmail,
      full_name: cleanName,
      message: "Administrator credentials updated successfully.",
    });
  }

  // Local SQLite mode
  const result = updateLocalAdminCredentials({
    adminId: profile.id,
    currentPassword: parsed.data.current_password,
    newEmail: cleanEmail,
    newFullName: cleanName,
    newPassword,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error || "Could not update credentials." },
      { status: result.error === "Current password is incorrect." ? 403 : 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    email: result.email,
    full_name: result.full_name,
    message: "Administrator credentials updated successfully.",
  });
}
