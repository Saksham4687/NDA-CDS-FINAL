import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { AiProviderError, generateMcqsWithAi } from "@/lib/ai/mcq-generator";

const PracticeGenerateSchema = z.object({
  subjectId: z.string().uuid("Select a valid subject."),
  topicId: z.string().uuid().optional().nullable(),
  unitName: z.string().max(120).optional().nullable(),
  topicName: z.string().max(150).optional().nullable(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  questionCount: z.union([z.literal(10), z.literal(20), z.literal(30), z.literal(50)]),
  durationMinutes: z.number().int().min(5).max(180),
  mode: z.enum(["practice", "exam"]).default("practice"),
});

export async function POST(request: Request) {
  const { profile, error } = await requireApiUser();
  if (error) return error;

  const limit = checkRateLimit(`student-ai:${profile.id}`, 8, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Please wait ${limit.resetAfterSeconds}s before starting another AI session.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = PracticeGenerateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid practice test configuration." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { subjectId, topicId, unitName, topicName, difficulty, questionCount, durationMinutes, mode } =
    parsed.data;

  const [{ data: subject }, { data: topic }, { data: settings }] = await Promise.all([
    admin.from("subjects").select("id, name").eq("id", subjectId).single(),
    topicId
      ? admin.from("topics").select("id, name, unit").eq("id", topicId).single()
      : Promise.resolve({ data: null }),
    admin.from("admin_settings").select("*").eq("id", 1).single(),
  ]);

  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  // Step 1: Reuse approved questions from the bank first to minimize AI API calls
  let qQuery = admin
    .from("questions")
    .select("id, question_hash")
    .eq("subject_id", subjectId)
    .eq("status", "approved")
    .eq("difficulty", difficulty);

  if (topicId) {
    qQuery = qQuery.eq("topic_id", topicId);
  }

  const { data: existingApproved } = await qQuery.limit(questionCount * 2);
  const shuffledExisting = [...(existingApproved ?? [])].sort(() => Math.random() - 0.5);
  const selectedIds: string[] = shuffledExisting.slice(0, questionCount).map((q) => q.id);

  // Step 2: Generate remaining questions via AI if bank has fewer than requested
  const remaining = questionCount - selectedIds.length;
  let aiWarning: string | null = null;

  if (remaining > 0) {
    try {
      // Fetch hashes to avoid duplicating questions already in DB
      const { data: hashRows } = await admin
        .from("questions")
        .select("question_hash")
        .eq("subject_id", subjectId);

      const existingHashes = new Set<string>(
        (hashRows ?? []).map((r) => r.question_hash)
      );

      const provider = settings?.ai_provider === "gemini" ? "gemini" : "groq";
      const aiResult = await generateMcqsWithAi({
        provider,
        subject: subject.name,
        unit: topic?.unit || unitName || undefined,
        topic: topic?.name || topicName || undefined,
        difficulty,
        count: remaining,
        existingHashes,
      });

      if (aiResult.questions.length > 0) {
        const insertRows = aiResult.questions.map((q) => ({
          subject_id: subjectId,
          topic_id: topicId || null,
          unit_name: topic?.unit || unitName || null,
          topic_name: topic?.name || topicName || q.topic,
          question_text: q.question,
          question_hash: q.question_hash,
          option_a: q.options.A,
          option_b: q.options.B,
          option_c: q.options.C,
          option_d: q.options.D,
          correct_option: q.correct_answer,
          explanation: q.explanation,
          difficulty: q.difficulty,
          source: aiResult.providerUsed === "gemini" ? "ai_gemini" : "ai_groq",
          status: "pending", // Admin reviews & approves AI questions in Question Bank
          created_by: profile.id,
        }));

        const { data: insertedQuestions, error: insertError } = await admin
          .from("questions")
          .upsert(insertRows, { onConflict: "question_hash", ignoreDuplicates: true })
          .select("id");

        if (!insertError && insertedQuestions) {
          for (const iq of insertedQuestions) {
            selectedIds.push(iq.id);
          }
        }
      }
    } catch (err) {
      if (err instanceof AiProviderError) {
        aiWarning = err.message;
      } else {
        aiWarning = "AI generation temporarily unavailable; using approved question bank.";
      }
    }
  }

  if (selectedIds.length === 0) {
    return NextResponse.json(
      {
        error:
          aiWarning ||
          "No approved questions are available for this selection yet, and AI generation is not configured. Please choose another topic or ask your administrator to add questions or configure AI API keys.",
      },
      { status: 422 }
    );
  }

  const positiveMarks = Number(settings?.default_positive_marks ?? 4);
  const negativeMarks = mode === "practice" ? 0 : Number(settings?.default_negative_marks ?? 1);
  const totalQuestions = selectedIds.length;
  const totalMarks = Number((totalQuestions * positiveMarks).toFixed(2));

  const titleTopic = topic?.name || topicName || "Mixed Topics";
  const testTitle = `${subject.name} – ${titleTopic} (${difficulty} ${mode === "practice" ? "Practice" : "Mock"})`;

  const { data: createdTest, error: testError } = await admin
    .from("tests")
    .insert({
      title: testTitle,
      description: `AI & Bank generated ${mode} session (${totalQuestions} MCQs, ${difficulty})`,
      subject_id: subjectId,
      topic_id: topicId || null,
      mode,
      difficulty,
      duration_minutes: durationMinutes,
      total_questions: totalQuestions,
      positive_marks: positiveMarks,
      negative_marks: negativeMarks,
      total_marks: totalMarks,
      max_attempts: 1,
      is_published: false,
      is_ai_generated_practice: true,
      created_by: profile.id,
    })
    .select()
    .single();

  if (testError || !createdTest) {
    return NextResponse.json(
      { error: testError?.message || "Failed to initialize test session." },
      { status: 500 }
    );
  }

  const testQuestionRows = selectedIds.map((qId, index) => ({
    test_id: createdTest.id,
    question_id: qId,
    question_order: index + 1,
  }));

  await admin.from("test_questions").insert(testQuestionRows);

  const { data: attempt, error: attemptError } = await admin
    .from("test_attempts")
    .insert({
      test_id: createdTest.id,
      student_id: profile.id,
      attempt_number: 1,
      mode,
      status: "in_progress",
      total_questions: totalQuestions,
      max_marks: totalMarks,
    })
    .select()
    .single();

  if (attemptError || !attempt) {
    return NextResponse.json(
      { error: attemptError?.message || "Failed to start test attempt." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    attemptId: attempt.id,
    testId: createdTest.id,
    totalQuestions,
    reusedFromBank: Math.min(shuffledExisting.length, questionCount),
    warning: aiWarning,
  });
}
