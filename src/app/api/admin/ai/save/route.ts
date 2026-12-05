import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { normalizeQuestionHash, sanitizeText } from "@/lib/security";

const SaveAiQuestionsSchema = z.object({
  subjectId: z.string().uuid(),
  topicId: z.string().uuid().optional().nullable(),
  unitName: z.string().max(120).optional().nullable(),
  topicName: z.string().max(150).optional().nullable(),
  providerUsed: z.enum(["groq", "gemini"]),
  questions: z
    .array(
      z.object({
        question: z.string().min(5).max(2000),
        options: z.object({
          A: z.string().min(1).max(600),
          B: z.string().min(1).max(600),
          C: z.string().min(1).max(600),
          D: z.string().min(1).max(600),
        }),
        correct_answer: z.enum(["A", "B", "C", "D"]),
        explanation: z.string().max(2000).default(""),
        difficulty: z.enum(["Easy", "Medium", "Hard"]),
      })
    )
    .min(1),
});

export async function POST(request: Request) {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = SaveAiQuestionsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid questions payload." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const rows = parsed.data.questions.map((q) => {
    const cleanQ = sanitizeText(q.question, 2000);
    return {
      subject_id: parsed.data.subjectId,
      topic_id: parsed.data.topicId || null,
      unit_name: parsed.data.unitName ? sanitizeText(parsed.data.unitName, 120) : null,
      topic_name: parsed.data.topicName ? sanitizeText(parsed.data.topicName, 150) : null,
      question_text: cleanQ,
      question_hash: normalizeQuestionHash(cleanQ),
      option_a: sanitizeText(q.options.A, 600),
      option_b: sanitizeText(q.options.B, 600),
      option_c: sanitizeText(q.options.C, 600),
      option_d: sanitizeText(q.options.D, 600),
      correct_option: q.correct_answer,
      explanation: sanitizeText(q.explanation, 2000),
      difficulty: q.difficulty,
      source: parsed.data.providerUsed === "gemini" ? "ai_gemini" : "ai_groq",
      status: "approved",
      created_by: profile.id,
      approved_by: profile.id,
    };
  });

  const { data, error: dbErr } = await admin
    .from("questions")
    .upsert(rows, { onConflict: "question_hash", ignoreDuplicates: true })
    .select("id");

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({
    savedCount: data?.length ?? 0,
    submittedCount: rows.length,
  });
}
