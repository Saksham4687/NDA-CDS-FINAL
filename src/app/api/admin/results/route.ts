import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const testId = searchParams.get("testId");

  const admin = createAdminClient();
  let query = admin
    .from("test_attempts")
    .select(
      `
      *,
      profiles ( id, full_name, email, prn_roll_number ),
      tests ( id, title, mode, subjects ( name ) )
    `
    )
    .in("status", ["submitted", "auto_submitted"])
    .order("submitted_at", { ascending: false });

  if (testId && testId !== "all") {
    query = query.eq("test_id", testId);
  }

  const [{ data: attempts, error: dbErr }, { data: tests }] = await Promise.all([
    query.limit(200),
    admin
      .from("tests")
      .select("id, title")
      .eq("is_ai_generated_practice", false)
      .order("created_at", { ascending: false }),
  ]);

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 500 });
  }

  return NextResponse.json({
    attempts: attempts ?? [],
    tests: tests ?? [],
  });
}
