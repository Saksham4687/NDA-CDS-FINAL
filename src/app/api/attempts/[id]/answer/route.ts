import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

const SaveAnswerSchema = z.object({
  questionId: z.string().uuid(),
  selectedOption: z.enum(["A", "B", "C", "D"]).nullable().optional(),
  isMarkedForReview: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = SaveAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid answer payload." }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: attempt } = await admin
    .from("test_attempts")
    .select("id, test_id, student_id, status")
    .eq("id", id)
    .eq("student_id", profile.id)
    .single();

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }

  if (attempt.status !== "in_progress") {
    return NextResponse.json(
      { error: "Attempt has already been submitted." },
      { status: 409 }
    );
  }

  // Ensure question actually belongs to this test
  const { data: belongs } = await admin
    .from("test_questions")
    .select("id")
    .eq("test_id", attempt.test_id)
    .eq("question_id", parsed.data.questionId)
    .maybeSingle();

  if (!belongs) {
    return NextResponse.json(
      { error: "Question does not belong to this test." },
      { status: 400 }
    );
  }

  const { data: existing } = await admin
    .from("student_answers")
    .select("selected_option, is_marked_for_review")
    .eq("attempt_id", attempt.id)
    .eq("question_id", parsed.data.questionId)
    .maybeSingle();

  const nextOption =
    parsed.data.selectedOption !== undefined
      ? parsed.data.selectedOption
      : existing?.selected_option ?? null;

  const nextReview =
    parsed.data.isMarkedForReview !== undefined
      ? parsed.data.isMarkedForReview
      : existing?.is_marked_for_review ?? false;

  const { error: upsertError } = await admin.from("student_answers").upsert(
    {
      attempt_id: attempt.id,
      question_id: parsed.data.questionId,
      selected_option: nextOption,
      is_marked_for_review: nextReview,
      answered_at: new Date().toISOString(),
    },
    { onConflict: "attempt_id,question_id" }
  );

  if (upsertError) {
    return NextResponse.json({ error: upsertError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
