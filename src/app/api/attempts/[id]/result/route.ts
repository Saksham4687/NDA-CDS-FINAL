import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import type { OptionKey, StudentAnswerReview } from "@/types/database";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const admin = createAdminClient();

  const { data: attempt, error: attError } = await admin
    .from("test_attempts")
    .select(
      `
      *,
      tests (
        id,
        title,
        mode,
        duration_minutes,
        positive_marks,
        negative_marks,
        subject_id,
        subjects ( name )
      )
    `
    )
    .eq("id", id)
    .single();

  if (attError || !attempt) {
    return NextResponse.json({ error: "Result not found." }, { status: 404 });
  }

  if (attempt.student_id !== profile.id && profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (attempt.status === "in_progress") {
    return NextResponse.json(
      { error: "Answers cannot be revealed before test submission." },
      { status: 403 }
    );
  }

  const [{ data: tqRows }, { data: answerRows }, { data: allTestAttempts }] =
    await Promise.all([
      admin
        .from("test_questions")
        .select(
          `
          question_order,
          questions (
            id,
            question_text,
            option_a,
            option_b,
            option_c,
            option_d,
            correct_option,
            explanation,
            difficulty
          )
        `
        )
        .eq("test_id", attempt.test_id)
        .order("question_order", { ascending: true }),
      admin
        .from("student_answers")
        .select("question_id, selected_option, is_correct, marks_awarded")
        .eq("attempt_id", attempt.id),
      admin
        .from("test_attempts")
        .select("id, student_id, marks_obtained, accuracy_percentage, time_taken_seconds")
        .eq("test_id", attempt.test_id)
        .in("status", ["submitted", "auto_submitted"])
        .order("marks_obtained", { ascending: false })
        .order("accuracy_percentage", { ascending: false })
        .order("time_taken_seconds", { ascending: true }),
    ]);

  const ansMap = new Map<
    string,
    { selected_option: OptionKey | null; is_correct: boolean | null; marks_awarded: number }
  >();
  for (const r of answerRows ?? []) {
    ansMap.set(r.question_id, {
      selected_option: r.selected_option as OptionKey | null,
      is_correct: r.is_correct,
      marks_awarded: Number(r.marks_awarded),
    });
  }

  const review: StudentAnswerReview[] = [];
  for (const row of tqRows ?? []) {
    const q = row.questions as unknown as {
      id: string;
      question_text: string;
      option_a: string;
      option_b: string;
      option_c: string;
      option_d: string;
      correct_option: OptionKey;
      explanation: string;
      difficulty: "Easy" | "Medium" | "Hard";
    } | null;

    if (!q) continue;
    const ans = ansMap.get(q.id);
    review.push({
      question_id: q.id,
      question_order: row.question_order,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      selected_option: ans?.selected_option ?? null,
      correct_option: q.correct_option,
      explanation: q.explanation,
      difficulty: q.difficulty,
      is_correct: ans?.is_correct ?? null,
      marks_awarded: ans?.marks_awarded ?? 0,
    });
  }

  const rankIndex = (allTestAttempts ?? []).findIndex((a) => a.id === attempt.id);
  const testRank = rankIndex >= 0 ? rankIndex + 1 : 1;
  const totalParticipants = (allTestAttempts ?? []).length || 1;

  return NextResponse.json({
    attempt,
    testRank,
    totalParticipants,
    review,
  });
}
