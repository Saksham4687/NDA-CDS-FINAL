import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { parseCsvRows } from "@/lib/csv";
import { normalizeQuestionHash, sanitizeText } from "@/lib/security";

const BulkItemSchema = z.object({
  question: z.string().min(5).max(2000),
  option_a: z.string().min(1).max(600),
  option_b: z.string().min(1).max(600),
  option_c: z.string().min(1).max(600),
  option_d: z.string().min(1).max(600),
  correct_option: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().max(2000).optional().default(""),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).optional().default("Medium"),
  topic_name: z.string().max(150).optional().nullable(),
});

const BulkUploadSchema = z.object({
  subject_id: z.string().uuid(),
  topic_id: z.string().uuid().optional().nullable(),
  format: z.enum(["csv", "json"]),
  content: z.string().min(2),
  autoApprove: z.boolean().default(true),
});

export async function POST(request: Request) {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = BulkUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid bulk upload payload." },
      { status: 400 }
    );
  }

  let rawItems: Array<Record<string, unknown>> = [];

  if (parsed.data.format === "csv") {
    const csvRows = parseCsvRows(parsed.data.content);
    rawItems = csvRows.map((row) => ({
      question: row.question || row.question_text || "",
      option_a: row.option_a || row.a || "",
      option_b: row.option_b || row.b || "",
      option_c: row.option_c || row.c || "",
      option_d: row.option_d || row.d || "",
      correct_option: (row.correct_option || row.correct_answer || "").toUpperCase(),
      explanation: row.explanation || "",
      difficulty: row.difficulty || "Medium",
      topic_name: row.topic || row.topic_name || null,
    }));
  } else {
    try {
      const jsonParsed = JSON.parse(parsed.data.content);
      const arr = Array.isArray(jsonParsed) ? jsonParsed : jsonParsed?.questions;
      if (!Array.isArray(arr)) {
        return NextResponse.json(
          { error: "JSON must be an array of MCQs or an object with a 'questions' array." },
          { status: 400 }
        );
      }
      rawItems = arr.map((item: Record<string, unknown>) => {
        const opts = (item.options || {}) as Record<string, unknown>;
        return {
          question: item.question || item.question_text || "",
          option_a: item.option_a || opts.A || opts.a || "",
          option_b: item.option_b || opts.B || opts.b || "",
          option_c: item.option_c || opts.C || opts.c || "",
          option_d: item.option_d || opts.D || opts.d || "",
          correct_option: String(item.correct_option || item.correct_answer || "").toUpperCase(),
          explanation: item.explanation || "",
          difficulty: item.difficulty || "Medium",
          topic_name: item.topic_name || item.topic || null,
        };
      });
    } catch {
      return NextResponse.json({ error: "Malformed JSON payload." }, { status: 400 });
    }
  }

  if (rawItems.length === 0) {
    return NextResponse.json({ error: "No questions found in uploaded file." }, { status: 400 });
  }

  const validRows: Array<Record<string, unknown>> = [];
  const errors: string[] = [];
  const seenHashes = new Set<string>();

  rawItems.forEach((raw, idx) => {
    const check = BulkItemSchema.safeParse(raw);
    if (!check.success) {
      errors.push(`Row ${idx + 1}: ${check.error.issues[0]?.message || "Invalid row"}`);
      return;
    }
    const cleanQ = sanitizeText(check.data.question, 2000);
    const hash = normalizeQuestionHash(cleanQ);
    if (seenHashes.has(hash)) {
      errors.push(`Row ${idx + 1}: Duplicate within upload`);
      return;
    }
    seenHashes.add(hash);

    validRows.push({
      subject_id: parsed.data.subject_id,
      topic_id: parsed.data.topic_id || null,
      topic_name: check.data.topic_name ? sanitizeText(check.data.topic_name, 150) : null,
      question_text: cleanQ,
      question_hash: hash,
      option_a: sanitizeText(check.data.option_a, 600),
      option_b: sanitizeText(check.data.option_b, 600),
      option_c: sanitizeText(check.data.option_c, 600),
      option_d: sanitizeText(check.data.option_d, 600),
      correct_option: check.data.correct_option,
      explanation: sanitizeText(check.data.explanation, 2000),
      difficulty: check.data.difficulty,
      source: parsed.data.format === "csv" ? "bulk_csv" : "bulk_json",
      status: parsed.data.autoApprove ? "approved" : "pending",
      created_by: profile.id,
      approved_by: parsed.data.autoApprove ? profile.id : null,
    });
  });

  if (validRows.length === 0) {
    return NextResponse.json(
      { error: "All rows failed validation.", details: errors.slice(0, 10) },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: inserted, error: dbErr } = await admin
    .from("questions")
    .upsert(validRows, { onConflict: "question_hash", ignoreDuplicates: true })
    .select("id");

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({
    importedCount: inserted?.length ?? 0,
    submittedRows: validRows.length,
    validationErrors: errors.slice(0, 15),
  });
}
