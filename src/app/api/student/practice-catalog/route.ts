import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const { profile, error } = await requireApiUser();
  if (error) return error;

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const [{ data: subjects }, { data: topics }, { data: tests }, { data: myAttempts }] =
    await Promise.all([
      admin.from("subjects").select("*").eq("is_active", true).order("name"),
      admin.from("topics").select("*").eq("is_active", true).order("unit").order("name"),
      admin
        .from("tests")
        .select(
          `
          *,
          subjects ( name, code ),
          topics ( name, unit )
        `
        )
        .eq("is_published", true)
        .eq("is_ai_generated_practice", false)
        .order("created_at", { ascending: false }),
      admin
        .from("test_attempts")
        .select("id, test_id, status")
        .eq("student_id", profile.id),
    ]);

  const attemptStatsByTest = new Map<
    string,
    { completedCount: number; inProgressAttemptId: string | null }
  >();

  for (const att of myAttempts ?? []) {
    const entry = attemptStatsByTest.get(att.test_id) || {
      completedCount: 0,
      inProgressAttemptId: null,
    };
    if (att.status === "in_progress") {
      entry.inProgressAttemptId = att.id;
    } else {
      entry.completedCount += 1;
    }
    attemptStatsByTest.set(att.test_id, entry);
  }

  const enrichedTests = (tests ?? []).map((t) => {
    const attInfo = attemptStatsByTest.get(t.id) || {
      completedCount: 0,
      inProgressAttemptId: null,
    };
    const isUpcoming = Boolean(t.starts_at && t.starts_at > nowIso);
    const isExpired = Boolean(t.ends_at && t.ends_at < nowIso);
    return {
      ...t,
      completed_attempts: attInfo.completedCount,
      in_progress_attempt_id: attInfo.inProgressAttemptId,
      is_upcoming: isUpcoming,
      is_expired: isExpired,
    };
  });

  return NextResponse.json({
    subjects: subjects ?? [],
    topics: topics ?? [],
    tests: enrichedTests,
  });
}
