import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const { profile, error } = await requireApiUser();
  if (error) return error;

  const admin = createAdminClient();

  const [{ data: attempts }, { data: leaderboardEntry }] = await Promise.all([
    admin
      .from("test_attempts")
      .select(
        `
        id,
        test_id,
        mode,
        status,
        started_at,
        submitted_at,
        time_taken_seconds,
        total_questions,
        correct_count,
        incorrect_count,
        unattempted_count,
        marks_obtained,
        max_marks,
        accuracy_percentage,
        tests (
          id,
          title,
          mode,
          subjects ( name )
        )
      `
      )
      .eq("student_id", profile.id)
      .in("status", ["submitted", "auto_submitted"])
      .order("submitted_at", { ascending: false })
      .limit(20),
    admin
      .from("leaderboard")
      .select("rank, total_marks, accuracy_percentage, best_score, tests_attempted")
      .eq("student_id", profile.id)
      .maybeSingle(),
  ]);

  const list = attempts ?? [];
  const totalTestsAttempted = list.length;
  const totalCorrect = list.reduce((acc, a) => acc + (a.correct_count ?? 0), 0);
  const totalIncorrect = list.reduce((acc, a) => acc + (a.incorrect_count ?? 0), 0);
  const totalQuestionsAttempted = totalCorrect + totalIncorrect;
  const overallAccuracy =
    totalQuestionsAttempted > 0
      ? Number(((totalCorrect / totalQuestionsAttempted) * 100).toFixed(2))
      : 0;
  const totalMarksSum = list.reduce((acc, a) => acc + Number(a.marks_obtained ?? 0), 0);
  const averageMarks =
    totalTestsAttempted > 0 ? Number((totalMarksSum / totalTestsAttempted).toFixed(2)) : 0;
  const bestScore =
    totalTestsAttempted > 0
      ? Math.max(...list.map((a) => Number(a.marks_obtained ?? 0)))
      : 0;

  // Chart series in chronological order (latest 10)
  const chartSeries = [...list]
    .slice(0, 10)
    .reverse()
    .map((item, idx) => {
      const testObj = item.tests as unknown as { title?: string } | null;
      const shortTitle =
        testObj?.title && testObj.title.length > 18
          ? `${testObj.title.slice(0, 16)}…`
          : testObj?.title || `Test ${idx + 1}`;
      return {
        name: shortTitle,
        marks: Number(item.marks_obtained),
        maxMarks: Number(item.max_marks),
        accuracy: Number(item.accuracy_percentage),
        correct: item.correct_count,
        incorrect: item.incorrect_count,
      };
    });

  return NextResponse.json({
    profile,
    stats: {
      totalTestsAttempted,
      totalQuestionsAttempted,
      totalCorrect,
      totalIncorrect,
      overallAccuracy,
      averageMarks,
      bestScore,
      currentRank: leaderboardEntry?.rank ?? null,
    },
    chartSeries,
    recentAttempts: list.slice(0, 8),
  });
}
