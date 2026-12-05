import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import type { LeaderboardRow } from "@/types/database";

export async function GET(request: Request) {
  const { profile, error } = await requireApiUser();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") || "overall"; // overall | subject | test
  const subjectId = searchParams.get("subjectId");
  const testId = searchParams.get("testId");
  const period = searchParams.get("period") || "all"; // all | weekly | monthly

  const admin = createAdminClient();

  const [{ data: settings }, { data: subjects }, { data: tests }] = await Promise.all([
    admin.from("admin_settings").select("*").eq("id", 1).single(),
    admin.from("subjects").select("id, name").eq("is_active", true).order("name"),
    admin
      .from("tests")
      .select("id, title")
      .eq("is_published", true)
      .eq("is_ai_generated_practice", false)
      .order("created_at", { ascending: false }),
  ]);

  const showRoll =
    profile.role === "admin" || (settings?.show_roll_number_on_leaderboard ?? true);
  const showName =
    profile.role === "admin" || (settings?.show_full_name_on_leaderboard ?? true);

  // Use precomputed global leaderboard when overall & all-time
  if (scope === "overall" && period === "all") {
    const { data: rows } = await admin
      .from("leaderboard")
      .select(
        `
        rank,
        student_id,
        total_marks,
        total_max_marks,
        accuracy_percentage,
        tests_attempted,
        total_time_seconds,
        best_score,
        profiles!inner (
          full_name,
          prn_roll_number,
          college_department,
          profile_photo_url,
          is_active
        )
      `
      )
      .order("rank", { ascending: true })
      .limit(100);

    const formatted: LeaderboardRow[] = (rows ?? []).map((r, index) => {
      const p = r.profiles as unknown as {
        full_name: string;
        prn_roll_number: string | null;
        college_department: string | null;
        profile_photo_url: string | null;
      };
      const isSelf = r.student_id === profile.id;
      return {
        rank: r.rank ?? index + 1,
        student_id: r.student_id,
        student_name:
          showName || isSelf ? p.full_name : `Student #${r.rank ?? index + 1}`,
        roll_number: showRoll || isSelf ? p.prn_roll_number : null,
        department: p.college_department ?? null,
        avatar_url: showName || isSelf ? p.profile_photo_url ?? null : null,
        total_marks: Number(r.total_marks),
        total_max_marks: Number(r.total_max_marks),
        accuracy_percentage: Number(r.accuracy_percentage),
        tests_attempted: r.tests_attempted,
        total_time_seconds: r.total_time_seconds,
        best_score: Number(r.best_score),
        is_current_student: isSelf,
      };
    });

    return NextResponse.json({
      leaderboard: formatted,
      subjects: subjects ?? [],
      tests: tests ?? [],
      privacy: { showRoll, showName },
    });
  }

  // Dynamic aggregation for subject-wise, test-wise, weekly, or monthly rankings
  let attemptQuery = admin
    .from("test_attempts")
    .select(
      `
      student_id,
      test_id,
      marks_obtained,
      max_marks,
      correct_count,
      incorrect_count,
      time_taken_seconds,
      submitted_at,
      tests!inner (
        subject_id
      ),
      profiles!inner (
        full_name,
        prn_roll_number,
        college_department,
        profile_photo_url,
        role,
        is_active
      )
    `
    )
    .in("status", ["submitted", "auto_submitted"])
    .eq("profiles.role", "student")
    .eq("profiles.is_active", true);

  if (scope === "subject" && subjectId) {
    attemptQuery = attemptQuery.eq("tests.subject_id", subjectId);
  }
  if (scope === "test" && testId) {
    attemptQuery = attemptQuery.eq("test_id", testId);
  }
  if (period === "weekly") {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    attemptQuery = attemptQuery.gte("submitted_at", since);
  } else if (period === "monthly") {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    attemptQuery = attemptQuery.gte("submitted_at", since);
  }

  const { data: attempts } = await attemptQuery;

  const grouped = new Map<
    string,
    {
      student_id: string;
      full_name: string;
      prn_roll_number: string | null;
      college_department: string | null;
      avatar_url: string | null;
      total_marks: number;
      total_max_marks: number;
      correct: number;
      incorrect: number;
      tests_attempted: number;
      total_time_seconds: number;
      best_score: number;
    }
  >();

  for (const a of attempts ?? []) {
    const p = a.profiles as unknown as {
      full_name: string;
      prn_roll_number: string | null;
      college_department: string | null;
      profile_photo_url: string | null;
    };
    const prev = grouped.get(a.student_id) || {
      student_id: a.student_id,
      full_name: p.full_name,
      prn_roll_number: p.prn_roll_number,
      college_department: p.college_department ?? null,
      avatar_url: p.profile_photo_url ?? null,
      total_marks: 0,
      total_max_marks: 0,
      correct: 0,
      incorrect: 0,
      tests_attempted: 0,
      total_time_seconds: 0,
      best_score: -Infinity,
    };

    const m = Number(a.marks_obtained);
    prev.total_marks += m;
    prev.total_max_marks += Number(a.max_marks);
    prev.correct += a.correct_count;
    prev.incorrect += a.incorrect_count;
    prev.tests_attempted += 1;
    prev.total_time_seconds += a.time_taken_seconds;
    prev.best_score = Math.max(prev.best_score, m);
    grouped.set(a.student_id, prev);
  }

  const sorted = Array.from(grouped.values())
    .map((g) => {
      const attemptedQ = g.correct + g.incorrect;
      const accuracy =
        attemptedQ > 0 ? Number(((g.correct / attemptedQ) * 100).toFixed(2)) : 0;
      return {
        ...g,
        accuracy_percentage: accuracy,
      };
    })
    .sort((a, b) => {
      if (b.total_marks !== a.total_marks) return b.total_marks - a.total_marks;
      if (b.accuracy_percentage !== a.accuracy_percentage) {
        return b.accuracy_percentage - a.accuracy_percentage;
      }
      return a.total_time_seconds - b.total_time_seconds;
    });

  const formatted: LeaderboardRow[] = sorted.slice(0, 100).map((item, idx) => {
    const isSelf = item.student_id === profile.id;
    return {
      rank: idx + 1,
      student_id: item.student_id,
      student_name:
        showName || isSelf ? item.full_name : `Student #${idx + 1}`,
      roll_number: showRoll || isSelf ? item.prn_roll_number : null,
      department: item.college_department ?? null,
      avatar_url: showName || isSelf ? item.avatar_url ?? null : null,
      total_marks: Number(item.total_marks.toFixed(2)),
      total_max_marks: Number(item.total_max_marks.toFixed(2)),
      accuracy_percentage: item.accuracy_percentage,
      tests_attempted: item.tests_attempted,
      total_time_seconds: item.total_time_seconds,
      best_score: item.best_score === -Infinity ? 0 : Number(item.best_score.toFixed(2)),
      is_current_student: isSelf,
    };
  });

  return NextResponse.json({
    leaderboard: formatted,
    subjects: subjects ?? [],
    tests: tests ?? [],
    privacy: { showRoll, showName },
  });
}
