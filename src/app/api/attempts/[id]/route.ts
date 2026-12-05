import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { finalizeTestAttempt } from "@/lib/exam-engine";
import type { OptionKey, SanitizedExamQuestion } from "@/types/database";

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
        description,
        mode,
        duration_minutes,
        positive_marks,
        negative_marks,
        total_marks,
        subjects ( name )
      )
    `
    )
    .eq("id", id)
    .single();

  if (attError || !attempt) {
    return NextResponse.json({ error: "Test attempt not found." }, { status: 404 });
  }

  if (attempt.student_id !== profile.id && profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (attempt.status !== "in_progress") {
    return NextResponse.json({
      attempt: {
        id: attempt.id,
        status: attempt.status,
      },
      redirectToResult: true,
    });
  }

  const testMeta = attempt.tests as unknown as {
    id: string;
    title: string;
    description: string | null;
    mode: string;
    duration_minutes: number;
    positive_marks: number;
    negative_marks: number;
    total_marks: number;
    subjects?: { name: string } | null;
  };

  const startedAtMs = new Date(attempt.started_at).getTime();
  const durationSeconds = (testMeta?.duration_minutes ?? 30) * 60;
  const elapsedSeconds = Math.floor((Date.now() - startedAtMs) / 1000);
  const remainingSeconds = Math.max(0, durationSeconds - elapsedSeconds);

  // Auto-submit on server if timer already expired
  if (remainingSeconds <= 0) {
    await finalizeTestAttempt(attempt.id, attempt.student_id, true);
    return NextResponse.json({
      attempt: {
        id: attempt.id,
        status: "auto_submitted",
      },
      redirectToResult: true,
    });
  }

  const [{ data: tqRows }, { data: savedAnswers }] = await Promise.all([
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
          difficulty,
          topic_name,
          subjects ( name )
        )
      `
      )
      .eq("test_id", attempt.test_id)
      .order("question_order", { ascending: true }),
    admin
      .from("student_answers")
      .select("question_id, selected_option, is_marked_for_review")
      .eq("attempt_id", attempt.id),
  ]);

  const savedMap = new Map<
    string,
    { selected_option: OptionKey | null; is_marked_for_review: boolean }
  >();
  for (const row of savedAnswers ?? []) {
    savedMap.set(row.question_id, {
      selected_option: row.selected_option as OptionKey | null,
      is_marked_for_review: Boolean(row.is_marked_for_review),
    });
  }

  // Strictly omit correct_option and explanation!
  const questions: SanitizedExamQuestion[] = [];
  for (const row of tqRows ?? []) {
    const q = row.questions as unknown as {
      id: string;
      question_text: string;
      option_a: string;
      option_b: string;
      option_c: string;
      option_d: string;
      difficulty: "Easy" | "Medium" | "Hard";
      topic_name: string | null;
      subjects?: { name: string } | null;
    } | null;

    if (!q) continue;
    const saved = savedMap.get(q.id);
    questions.push({
      id: q.id,
      question_order: row.question_order,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      difficulty: q.difficulty,
      subject_name: q.subjects?.name || testMeta?.subjects?.name,
      topic_name: q.topic_name || undefined,
      selected_option: saved?.selected_option ?? null,
      is_marked_for_review: saved?.is_marked_for_review ?? false,
    });
  }

  return NextResponse.json({
    attempt: {
      id: attempt.id,
      test_id: attempt.test_id,
      status: attempt.status,
      mode: attempt.mode,
      started_at: attempt.started_at,
      remaining_seconds: remainingSeconds,
    },
    test: testMeta,
    questions,
    redirectToResult: false,
  });
}
