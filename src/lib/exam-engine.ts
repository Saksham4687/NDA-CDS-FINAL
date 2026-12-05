import { createAdminClient } from "@/lib/supabase/server";
import type { OptionKey } from "@/types/database";

export interface SubmitAttemptResult {
  attemptId: string;
  status: "submitted" | "auto_submitted";
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  marksObtained: number;
  maxMarks: number;
  accuracyPercentage: number;
  timeTakenSeconds: number;
}

/**
 * Server-side authoritative evaluation and submission of a test attempt.
 * Prevents duplicate submissions and never trusts client-supplied scores.
 */
export async function finalizeTestAttempt(
  attemptId: string,
  studentId: string,
  isAutoSubmit = false
): Promise<SubmitAttemptResult> {
  const admin = createAdminClient();

  const { data: attempt, error: attemptError } = await admin
    .from("test_attempts")
    .select(
      `
      *,
      tests (
        id,
        duration_minutes,
        positive_marks,
        negative_marks
      )
    `
    )
    .eq("id", attemptId)
    .eq("student_id", studentId)
    .single();

  if (attemptError || !attempt) {
    throw new Error("Test attempt not found.");
  }

  // Idempotent return if already submitted (prevents duplicate scoring)
  if (attempt.status !== "in_progress") {
    return {
      attemptId: attempt.id,
      status: attempt.status as "submitted" | "auto_submitted",
      totalQuestions: attempt.total_questions,
      correctCount: attempt.correct_count,
      incorrectCount: attempt.incorrect_count,
      unattemptedCount: attempt.unattempted_count,
      marksObtained: Number(attempt.marks_obtained),
      maxMarks: Number(attempt.max_marks),
      accuracyPercentage: Number(attempt.accuracy_percentage),
      timeTakenSeconds: attempt.time_taken_seconds,
    };
  }

  const testConfig = attempt.tests as {
    id: string;
    duration_minutes: number;
    positive_marks: number;
    negative_marks: number;
  };

  const positiveMarks = Number(testConfig?.positive_marks ?? 4);
  const negativeMarks = Number(testConfig?.negative_marks ?? 1);
  const maxAllowedSeconds = (testConfig?.duration_minutes ?? 30) * 60;

  // Fetch authoritative test questions & correct options
  const { data: testQuestions, error: tqError } = await admin
    .from("test_questions")
    .select(
      `
      question_id,
      marks_override,
      questions (
        id,
        correct_option
      )
    `
    )
    .eq("test_id", attempt.test_id)
    .order("question_order", { ascending: true });

  if (tqError || !testQuestions) {
    throw new Error("Failed to load test questions for grading.");
  }

  const { data: savedAnswers } = await admin
    .from("student_answers")
    .select("*")
    .eq("attempt_id", attemptId);

  const answerByQuestionId = new Map<string, { id: string; selected_option: OptionKey | null }>();
  for (const ans of savedAnswers ?? []) {
    answerByQuestionId.set(ans.question_id, {
      id: ans.id,
      selected_option: ans.selected_option as OptionKey | null,
    });
  }

  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let marksObtained = 0;
  let maxMarks = 0;

  const upsertRows: Array<{
    attempt_id: string;
    question_id: string;
    selected_option: OptionKey | null;
    is_correct: boolean | null;
    marks_awarded: number;
  }> = [];

  for (const tq of testQuestions) {
    const q = tq.questions as unknown as { id: string; correct_option: OptionKey } | null;
    if (!q) continue;

    const qPositive = tq.marks_override ? Number(tq.marks_override) : positiveMarks;
    maxMarks += qPositive;

    const saved = answerByQuestionId.get(q.id);
    const selected = saved?.selected_option ?? null;

    if (!selected) {
      unattemptedCount++;
      upsertRows.push({
        attempt_id: attemptId,
        question_id: q.id,
        selected_option: null,
        is_correct: null,
        marks_awarded: 0,
      });
    } else if (selected === q.correct_option) {
      correctCount++;
      marksObtained += qPositive;
      upsertRows.push({
        attempt_id: attemptId,
        question_id: q.id,
        selected_option: selected,
        is_correct: true,
        marks_awarded: qPositive,
      });
    } else {
      incorrectCount++;
      marksObtained -= negativeMarks;
      upsertRows.push({
        attempt_id: attemptId,
        question_id: q.id,
        selected_option: selected,
        is_correct: false,
        marks_awarded: -negativeMarks,
      });
    }
  }

  if (upsertRows.length > 0) {
    await admin
      .from("student_answers")
      .upsert(upsertRows, { onConflict: "attempt_id,question_id" });
  }

  const totalQuestions = testQuestions.length;
  const attempted = correctCount + incorrectCount;
  const accuracyPercentage =
    attempted > 0 ? Number(((correctCount / attempted) * 100).toFixed(2)) : 0;

  const now = new Date();
  const startedAt = new Date(attempt.started_at);
  const rawSeconds = Math.max(1, Math.floor((now.getTime() - startedAt.getTime()) / 1000));
  const timeTakenSeconds = Math.min(rawSeconds, maxAllowedSeconds);
  const finalStatus = isAutoSubmit ? "auto_submitted" : "submitted";

  // Atomic conditional update to prevent race condition duplicate submissions
  const { data: updatedAttempt, error: updateError } = await admin
    .from("test_attempts")
    .update({
      status: finalStatus,
      submitted_at: now.toISOString(),
      time_taken_seconds: timeTakenSeconds,
      total_questions: totalQuestions,
      correct_count: correctCount,
      incorrect_count: incorrectCount,
      unattempted_count: unattemptedCount,
      marks_obtained: Number(marksObtained.toFixed(2)),
      max_marks: Number(maxMarks.toFixed(2)),
      accuracy_percentage: accuracyPercentage,
    })
    .eq("id", attemptId)
    .eq("status", "in_progress")
    .select()
    .single();

  if (updateError || !updatedAttempt) {
    // Another request already submitted this attempt
    const { data: latest } = await admin
      .from("test_attempts")
      .select("*")
      .eq("id", attemptId)
      .single();
    if (latest) {
      return {
        attemptId: latest.id,
        status: latest.status as "submitted" | "auto_submitted",
        totalQuestions: latest.total_questions,
        correctCount: latest.correct_count,
        incorrectCount: latest.incorrect_count,
        unattemptedCount: latest.unattempted_count,
        marksObtained: Number(latest.marks_obtained),
        maxMarks: Number(latest.max_marks),
        accuracyPercentage: Number(latest.accuracy_percentage),
        timeTakenSeconds: latest.time_taken_seconds,
      };
    }
    throw new Error("Failed to finalize test attempt.");
  }

  // Update global leaderboard rankings on server
  await admin.rpc("recalculate_leaderboard");

  return {
    attemptId: updatedAttempt.id,
    status: finalStatus,
    totalQuestions,
    correctCount,
    incorrectCount,
    unattemptedCount,
    marksObtained: Number(marksObtained.toFixed(2)),
    maxMarks: Number(maxMarks.toFixed(2)),
    accuracyPercentage,
    timeTakenSeconds,
  };
}
