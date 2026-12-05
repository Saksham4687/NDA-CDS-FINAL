import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const admin = createAdminClient();

  const [
    { count: totalStudents },
    { count: activeStudents },
    { count: totalTests },
    { count: totalQuestions },
    { count: pendingQuestions },
    { count: totalAttempts },
    { data: attemptMarks },
    { data: recentRegistrations },
    { data: recentAttempts },
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "student"),
    admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "student")
      .eq("is_active", true),
    admin
      .from("tests")
      .select("*", { count: "exact", head: true })
      .eq("is_ai_generated_practice", false),
    admin.from("questions").select("*", { count: "exact", head: true }),
    admin
      .from("questions")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
    admin
      .from("test_attempts")
      .select("*", { count: "exact", head: true })
      .in("status", ["submitted", "auto_submitted"]),
    admin
      .from("test_attempts")
      .select("marks_obtained")
      .in("status", ["submitted", "auto_submitted"]),
    admin
      .from("profiles")
      .select("id, full_name, email, prn_roll_number, college_department, academic_year, is_active, created_at")
      .eq("role", "student")
      .order("created_at", { ascending: false })
      .limit(8),
    admin
      .from("test_attempts")
      .select(
        `
        id,
        marks_obtained,
        max_marks,
        accuracy_percentage,
        submitted_at,
        profiles ( full_name, prn_roll_number ),
        tests ( title )
      `
      )
      .in("status", ["submitted", "auto_submitted"])
      .order("submitted_at", { ascending: false })
      .limit(8),
  ]);

  const marksList = (attemptMarks ?? []).map((m) => Number(m.marks_obtained ?? 0));
  const avgMarks =
    marksList.length > 0
      ? Number((marksList.reduce((a, b) => a + b, 0) / marksList.length).toFixed(2))
      : 0;

  return NextResponse.json({
    stats: {
      totalStudents: totalStudents ?? 0,
      activeStudents: activeStudents ?? 0,
      totalTests: totalTests ?? 0,
      totalQuestions: totalQuestions ?? 0,
      pendingQuestions: pendingQuestions ?? 0,
      totalAttempts: totalAttempts ?? 0,
      averageStudentMarks: avgMarks,
    },
    recentRegistrations: recentRegistrations ?? [],
    recentAttempts: recentAttempts ?? [],
  });
}
