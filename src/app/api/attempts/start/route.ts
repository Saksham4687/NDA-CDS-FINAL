import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

const StartSchema = z.object({
  testId: z.string().uuid("Invalid test ID."),
});

export async function POST(request: Request) {
  const { profile, error } = await requireApiUser();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = StartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid testId is required." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: test, error: testError } = await admin
    .from("tests")
    .select("*")
    .eq("id", parsed.data.testId)
    .single();

  if (testError || !test || !test.is_published) {
    return NextResponse.json({ error: "Test not found or not published." }, { status: 404 });
  }

  const now = new Date();
  if (test.starts_at && new Date(test.starts_at) > now) {
    return NextResponse.json(
      { error: "This test has not started yet." },
      { status: 403 }
    );
  }
  if (test.ends_at && new Date(test.ends_at) < now) {
    return NextResponse.json(
      { error: "The availability window for this test has ended." },
      { status: 403 }
    );
  }

  // Check existing attempts for this student
  const { data: existingAttempts } = await admin
    .from("test_attempts")
    .select("*")
    .eq("test_id", test.id)
    .eq("student_id", profile.id)
    .order("attempt_number", { ascending: false });

  const inProgress = (existingAttempts ?? []).find((a) => a.status === "in_progress");
  if (inProgress) {
    return NextResponse.json({ attemptId: inProgress.id, resumed: true });
  }

  const completedCount = (existingAttempts ?? []).filter(
    (a) => a.status !== "in_progress"
  ).length;

  if (test.max_attempts > 0 && completedCount >= test.max_attempts) {
    return NextResponse.json(
      { error: `Maximum allowed attempts (${test.max_attempts}) reached for this test.` },
      { status: 403 }
    );
  }

  const { count: questionCount } = await admin
    .from("test_questions")
    .select("*", { count: "exact", head: true })
    .eq("test_id", test.id);

  if (!questionCount || questionCount === 0) {
    return NextResponse.json(
      { error: "This test does not have any questions assigned yet." },
      { status: 400 }
    );
  }

  const nextAttemptNumber = (existingAttempts?.[0]?.attempt_number ?? 0) + 1;

  const { data: attempt, error: insertError } = await admin
    .from("test_attempts")
    .insert({
      test_id: test.id,
      student_id: profile.id,
      attempt_number: nextAttemptNumber,
      mode: test.mode,
      status: "in_progress",
      total_questions: questionCount,
      max_marks: Number((questionCount * Number(test.positive_marks)).toFixed(2)),
    })
    .select()
    .single();

  if (insertError || !attempt) {
    return NextResponse.json(
      { error: insertError?.message || "Could not create test attempt." },
      { status: 500 }
    );
  }

  return NextResponse.json({ attemptId: attempt.id, resumed: false });
}
