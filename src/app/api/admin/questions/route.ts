import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { normalizeQuestionHash, sanitizeText } from "@/lib/security";

const QuestionCreateSchema = z.object({
  subject_id: z.string().uuid(),
  topic_id: z.string().uuid().optional().nullable(),
  unit_name: z.string().max(120).optional().nullable(),
  topic_name: z.string().max(150).optional().nullable(),
  question_text: z.string().min(5).max(2000),
  option_a: z.string().min(1).max(600),
  option_b: z.string().min(1).max(600),
  option_c: z.string().min(1).max(600),
  option_d: z.string().min(1).max(600),
  correct_option: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().max(2000).default(""),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  status: z.enum(["pending", "approved", "rejected"]).default("approved"),
});

const QuestionPatchSchema = z.object({
  id: z.string().uuid(),
  subject_id: z.string().uuid().optional(),
  topic_id: z.string().uuid().optional().nullable(),
  topic_name: z.string().max(150).optional().nullable(),
  question_text: z.string().min(5).max(2000).optional(),
  option_a: z.string().min(1).max(600).optional(),
  option_b: z.string().min(1).max(600).optional(),
  option_c: z.string().min(1).max(600).optional(),
  option_d: z.string().min(1).max(600).optional(),
  correct_option: z.enum(["A", "B", "C", "D"]).optional(),
  explanation: z.string().max(2000).optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

export async function GET(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");
  const topicId = searchParams.get("topicId");
  const difficulty = searchParams.get("difficulty");
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim() || "";

  const admin = createAdminClient();
  let query = admin
    .from("questions")
    .select(
      `
      *,
      subjects ( name, code ),
      topics ( name, unit )
    `
    )
    .order("created_at", { ascending: false });

  if (subjectId && subjectId !== "all") query = query.eq("subject_id", subjectId);
  if (topicId && topicId !== "all") query = query.eq("topic_id", topicId);
  if (difficulty && difficulty !== "all") query = query.eq("difficulty", difficulty);
  if (status && status !== "all") query = query.eq("status", status);
  if (search) query = query.ilike("question_text", `%${search}%`);

  const { data, error: dbErr } = await query.limit(200);
  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 500 });
  }

  return NextResponse.json({ questions: data ?? [] });
}

export async function POST(request: Request) {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = QuestionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid question fields." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const cleanQuestion = sanitizeText(parsed.data.question_text, 2000);
  const hash = normalizeQuestionHash(cleanQuestion);

  const { data: existing } = await admin
    .from("questions")
    .select("id")
    .eq("question_hash", hash)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: "A duplicate question with the same text already exists in the bank." },
      { status: 409 }
    );
  }

  const { data, error: dbErr } = await admin
    .from("questions")
    .insert({
      subject_id: parsed.data.subject_id,
      topic_id: parsed.data.topic_id || null,
      unit_name: parsed.data.unit_name ? sanitizeText(parsed.data.unit_name, 120) : null,
      topic_name: parsed.data.topic_name ? sanitizeText(parsed.data.topic_name, 150) : null,
      question_text: cleanQuestion,
      question_hash: hash,
      option_a: sanitizeText(parsed.data.option_a, 600),
      option_b: sanitizeText(parsed.data.option_b, 600),
      option_c: sanitizeText(parsed.data.option_c, 600),
      option_d: sanitizeText(parsed.data.option_d, 600),
      correct_option: parsed.data.correct_option,
      explanation: sanitizeText(parsed.data.explanation, 2000),
      difficulty: parsed.data.difficulty,
      source: "manual",
      status: parsed.data.status,
      created_by: profile.id,
      approved_by: parsed.data.status === "approved" ? profile.id : null,
    })
    .select("*, subjects ( name, code ), topics ( name, unit )")
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ question: data });
}

export async function PATCH(request: Request) {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = QuestionPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const updates: Record<string, unknown> = {};

  if (parsed.data.subject_id !== undefined) updates.subject_id = parsed.data.subject_id;
  if (parsed.data.topic_id !== undefined) updates.topic_id = parsed.data.topic_id;
  if (parsed.data.topic_name !== undefined) {
    updates.topic_name = parsed.data.topic_name
      ? sanitizeText(parsed.data.topic_name, 150)
      : null;
  }
  if (parsed.data.question_text !== undefined) {
    const cleanQ = sanitizeText(parsed.data.question_text, 2000);
    updates.question_text = cleanQ;
    updates.question_hash = normalizeQuestionHash(cleanQ);
  }
  if (parsed.data.option_a !== undefined) updates.option_a = sanitizeText(parsed.data.option_a, 600);
  if (parsed.data.option_b !== undefined) updates.option_b = sanitizeText(parsed.data.option_b, 600);
  if (parsed.data.option_c !== undefined) updates.option_c = sanitizeText(parsed.data.option_c, 600);
  if (parsed.data.option_d !== undefined) updates.option_d = sanitizeText(parsed.data.option_d, 600);
  if (parsed.data.correct_option !== undefined) updates.correct_option = parsed.data.correct_option;
  if (parsed.data.explanation !== undefined) {
    updates.explanation = sanitizeText(parsed.data.explanation, 2000);
  }
  if (parsed.data.difficulty !== undefined) updates.difficulty = parsed.data.difficulty;
  if (parsed.data.status !== undefined) {
    updates.status = parsed.data.status;
    if (parsed.data.status === "approved") {
      updates.approved_by = profile.id;
    }
  }

  const { data, error: dbErr } = await admin
    .from("questions")
    .update(updates)
    .eq("id", parsed.data.id)
    .select("*, subjects ( name, code ), topics ( name, unit )")
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ question: data });
}

export async function DELETE(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Question id is required." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error: dbErr } = await admin.from("questions").delete().eq("id", id);
  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
