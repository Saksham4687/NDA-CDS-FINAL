import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { sanitizeText } from "@/lib/security";

const UpdateStudentSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().min(2).max(120).optional(),
  mobile_number: z.string().max(20).optional().nullable(),
  prn_roll_number: z.string().max(60).optional().nullable(),
  college_department: z.string().max(150).optional().nullable(),
  academic_year: z.string().max(60).optional().nullable(),
  is_active: z.boolean().optional(),
});

export async function GET(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() || "";
  const status = searchParams.get("status") || "all";

  const admin = createAdminClient();
  let query = admin
    .from("profiles")
    .select("*")
    .eq("role", "student")
    .order("created_at", { ascending: false });

  if (status === "active") query = query.eq("is_active", true);
  if (status === "inactive") query = query.eq("is_active", false);

  if (search) {
    query = query.or(
      `full_name.ilike.%${search}%,email.ilike.%${search}%,prn_roll_number.ilike.%${search}%`
    );
  }

  const { data: students, error: dbError } = await query.limit(200);
  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({ students: students ?? [] });
}

export async function PATCH(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = UpdateStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid student update payload." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const payload: Record<string, unknown> = {};
  if (parsed.data.full_name !== undefined) {
    payload.full_name = sanitizeText(parsed.data.full_name, 120);
  }
  if (parsed.data.mobile_number !== undefined) {
    payload.mobile_number = parsed.data.mobile_number
      ? sanitizeText(parsed.data.mobile_number, 20)
      : null;
  }
  if (parsed.data.prn_roll_number !== undefined) {
    payload.prn_roll_number = parsed.data.prn_roll_number
      ? sanitizeText(parsed.data.prn_roll_number, 60)
      : null;
  }
  if (parsed.data.college_department !== undefined) {
    payload.college_department = parsed.data.college_department
      ? sanitizeText(parsed.data.college_department, 150)
      : null;
  }
  if (parsed.data.academic_year !== undefined) {
    payload.academic_year = parsed.data.academic_year
      ? sanitizeText(parsed.data.academic_year, 60)
      : null;
  }
  if (parsed.data.is_active !== undefined) {
    payload.is_active = parsed.data.is_active;
  }

  const { data: updated, error: updateError } = await admin
    .from("profiles")
    .update(payload)
    .eq("id", parsed.data.id)
    .eq("role", "student")
    .select()
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  return NextResponse.json({ student: updated });
}
