import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { parseHtmlMockTest } from "@/lib/import/html-test-parser";
import { normalizeQuestionHash, sanitizeText } from "@/lib/security";

const ImportHtmlTestSchema = z.object({
  html: z.string().min(20, "Uploaded HTML file is empty."),
  title: z.string().min(3, "Test title must be at least 3 characters.").max(200),
  description: z.string().max(1000).optional().nullable(),
  subject_id: z.string().uuid("Please select a valid category / subject."),
  mode: z.enum(["exam", "practice"]).default("exam"),
  difficulty: z.enum(["Easy", "Medium", "Hard", "Mixed"]).default("Medium"),
  duration_minutes: z.number().int().min(1).max(360),
  positive_marks: z.number().positive().max(100),
  negative_marks: z.number().min(0).max(100),
  max_attempts: z.number().int().min(0).max(50).default(0),
  is_published: z.boolean().default(true),
});

export async function POST(request: Request) {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsedBody = ImportHtmlTestSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: parsedBody.error.issues[0]?.message || "Invalid HTML import request." },
      { status: 400 }
    );
  }

  let parsedHtml;
  try {
    parsedHtml = parseHtmlMockTest(parsedBody.data.html);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not extract valid MCQs from the HTML file.",
      },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const seenHashes = new Set<string>();
  const uniqueQuestions: Array<{
    hash: string;
    row: Record<string, unknown>;
  }> = [];

  for (const item of parsedHtml.questions) {
    const cleanQ = sanitizeText(item.question_text, 4000);
    if (!cleanQ) continue;
    const hash = normalizeQuestionHash(cleanQ);
    if (seenHashes.has(hash)) continue;
    seenHashes.add(hash);

    uniqueQuestions.push({
      hash,
      row: {
        subject_id: parsedBody.data.subject_id,
        topic_id: null,
        unit_name: item.unit_name ? sanitizeText(item.unit_name, 140) : null,
        topic_name: item.topic_name ? sanitizeText(item.topic_name, 140) : null,
        question_text: cleanQ,
        question_hash: hash,
        option_a: sanitizeText(item.option_a, 600),
        option_b: sanitizeText(item.option_b, 600),
        option_c: sanitizeText(item.option_c, 600),
        option_d: sanitizeText(item.option_d, 600),
        correct_option: item.correct_option,
        explanation: sanitizeText(item.explanation || "", 2000),
        difficulty: item.difficulty,
        source: "bulk_json",
        status: "approved",
        created_by: profile.id,
        approved_by: profile.id,
      },
    });
  }

  if (uniqueQuestions.length === 0) {
    return NextResponse.json(
      { error: "No valid questions remained after sanitization." },
      { status: 400 }
    );
  }

  const { error: upsertErr } = await admin
    .from("questions")
    .upsert(
      uniqueQuestions.map((u) => u.row),
      { onConflict: "question_hash", ignoreDuplicates: true }
    );

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 400 });
  }

  // Retrieve exact question IDs (including pre-existing deduplicated rows) in order
  const hashes = uniqueQuestions.map((u) => u.hash);
  const idByHash = new Map<string, string>();
  const chunkSize = 100;
  for (let i = 0; i < hashes.length; i += chunkSize) {
    const chunk = hashes.slice(i, i + chunkSize);
    const { data: qRows, error: fetchErr } = await admin
      .from("questions")
      .select("id, question_hash")
      .in("question_hash", chunk);
    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 400 });
    }
    for (const r of qRows ?? []) {
      idByHash.set(r.question_hash as string, r.id as string);
    }
  }

  const orderedQuestionIds = hashes
    .map((h) => idByHash.get(h))
    .filter((id): id is string => Boolean(id));

  if (orderedQuestionIds.length === 0) {
    return NextResponse.json(
      { error: "Questions could not be indexed for the test." },
      { status: 500 }
    );
  }

  const totalQuestions = orderedQuestionIds.length;
  const totalMarks = Number((totalQuestions * parsedBody.data.positive_marks).toFixed(2));

  const { data: createdTest, error: testErr } = await admin
    .from("tests")
    .insert({
      title: sanitizeText(parsedBody.data.title, 200),
      description: parsedBody.data.description
        ? sanitizeText(parsedBody.data.description, 1000)
        : parsedHtml.suggestedDescription,
      subject_id: parsedBody.data.subject_id,
      topic_id: null,
      mode: parsedBody.data.mode,
      difficulty: parsedBody.data.difficulty,
      duration_minutes: parsedBody.data.duration_minutes,
      total_questions: totalQuestions,
      positive_marks: parsedBody.data.positive_marks,
      negative_marks: parsedBody.data.negative_marks,
      total_marks: totalMarks,
      max_attempts: parsedBody.data.max_attempts,
      is_published: parsedBody.data.is_published,
      is_ai_generated_practice: false,
      created_by: profile.id,
    })
    .select("*")
    .single();

  if (testErr || !createdTest) {
    return NextResponse.json(
      { error: testErr?.message || "Failed to create test record." },
      { status: 400 }
    );
  }

  const linkRows = orderedQuestionIds.map((qid, idx) => ({
    test_id: createdTest.id,
    question_id: qid,
    question_order: idx + 1,
  }));

  const { error: linkErr } = await admin.from("test_questions").insert(linkRows);
  if (linkErr) {
    await admin.from("tests").delete().eq("id", createdTest.id);
    return NextResponse.json({ error: linkErr.message }, { status: 400 });
  }

  return NextResponse.json(
    {
      test: createdTest,
      importedQuestions: totalQuestions,
      format: parsedHtml.format,
    },
    { status: 201 }
  );
}
