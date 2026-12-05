import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { sanitizeText } from "@/lib/security";

const CreateTestSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(1000).optional().nullable(),
  subject_id: z.string().uuid().optional().nullable(),
  topic_id: z.string().uuid().optional().nullable(),
  mode: z.enum(["practice", "exam"]).default("exam"),
  difficulty: z.enum(["Easy", "Medium", "Hard", "Mixed"]).default("Mixed"),
  duration_minutes: z.number().int().min(1).max(360),
  positive_marks: z.number().positive().max(100),
  negative_marks: z.number().min(0).max(100),
  max_attempts: z.number().int().min(0).max(50).default(1),
  starts_at: z.string().optional().nullable(),
  ends_at: z.string().optional().nullable(),
  is_published: z.boolean().default(false),
  question_ids: z.array(z.string().uuid()).min(1, "Select at least one approved question."),
});

const PatchTestSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(3).max(200).optional(),
  description: z.string().max(1000).optional().nullable(),
  mode: z.enum(["practice", "exam"]).optional(),
  duration_minutes: z.number().int().min(1).max(360).optional(),
  positive_marks: z.number().positive().max(100).optional(),
  negative_marks: z.number().min(0).max(100).optional(),
  max_attempts: z.number().int().min(0).max(50).optional(),
  starts_at: z.string().optional().nullable(),
  ends_at: z.string().optional().nullable(),
  is_published: z.boolean().optional(),
  question_ids: z.array(z.string().uuid()).optional(),
});

export async function GET() {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const admin = createAdminClient();
  const [{ data: tests }, { data: attempts }] = await Promise.all([
    admin
      .from("tests")
      .select(
        `
        *,
        subjects ( name, code ),
        topics ( name, unit ),
        test_questions ( question_id )
      `
      )
      .eq("is_ai_generated_practice", false)
      .order("created_at", { ascending: false }),
    admin
      .from("test_attempts")
      .select("test_id, marks_obtained, status")
      .in("status", ["submitted", "auto_submitted"]),
  ]);

  const statsMap = new Map<string, { attemptsCount: number; totalMarks: number }>();
  for (const a of attempts ?? []) {
    const prev = statsMap.get(a.test_id) || { attemptsCount: 0, totalMarks: 0 };
    prev.attemptsCount += 1;
    prev.totalMarks += Number(a.marks_obtained ?? 0);
    statsMap.set(a.test_id, prev);
  }

  const enriched = (tests ?? []).map((t) => {
    const stat = statsMap.get(t.id) || { attemptsCount: 0, totalMarks: 0 };
    const tqs = (t.test_questions as Array<{ question_id: string }>) ?? [];
    return {
      ...t,
      question_ids: tqs.map((q) => q.question_id),
      attempts_count: stat.attemptsCount,
      avg_marks:
        stat.attemptsCount > 0
          ? Number((stat.totalMarks / stat.attemptsCount).toFixed(2))
          : 0,
    };
  });

  return NextResponse.json({ tests: enriched });
}

export async function POST(request: Request) {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = CreateTestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid test payload." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const uniqueQIds = Array.from(new Set(parsed.data.question_ids));
  const totalQuestions = uniqueQIds.length;
  const totalMarks = Number((totalQuestions * parsed.data.positive_marks).toFixed(2));

  const { data: test, error: dbErr } = await admin
    .from("tests")
    .insert({
      title: sanitizeText(parsed.data.title, 200),
      description: parsed.data.description
        ? sanitizeText(parsed.data.description, 1000)
        : null,
      subject_id: parsed.data.subject_id || null,
      topic_id: parsed.data.topic_id || null,
      mode: parsed.data.mode,
      difficulty: parsed.data.difficulty,
      duration_minutes: parsed.data.duration_minutes,
      total_questions: totalQuestions,
      positive_marks: parsed.data.positive_marks,
      negative_marks: parsed.data.negative_marks,
      total_marks: totalMarks,
      max_attempts: parsed.data.max_attempts,
      starts_at: parsed.data.starts_at || null,
      ends_at: parsed.data.ends_at || null,
      is_published: parsed.data.is_published,
      is_ai_generated_practice: false,
      created_by: profile.id,
    })
    .select()
    .single();

  if (dbErr || !test) {
    return NextResponse.json({ error: dbErr?.message || "Failed to create test." }, { status: 400 });
  }

  const tqRows = uniqueQIds.map((qid, idx) => ({
    test_id: test.id,
    question_id: qid,
    question_order: idx + 1,
  }));
  await admin.from("test_questions").insert(tqRows);

  return NextResponse.json({ test });
}

export async function PATCH(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = PatchTestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid test update payload." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const updates: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updates.title = sanitizeText(parsed.data.title, 200);
  if (parsed.data.description !== undefined) {
    updates.description = parsed.data.description
      ? sanitizeText(parsed.data.description, 1000)
      : null;
  }
  if (parsed.data.mode !== undefined) updates.mode = parsed.data.mode;
  if (parsed.data.duration_minutes !== undefined) updates.duration_minutes = parsed.data.duration_minutes;
  if (parsed.data.positive_marks !== undefined) updates.positive_marks = parsed.data.positive_marks;
  if (parsed.data.negative_marks !== undefined) updates.negative_marks = parsed.data.negative_marks;
  if (parsed.data.max_attempts !== undefined) updates.max_attempts = parsed.data.max_attempts;
  if (parsed.data.starts_at !== undefined) updates.starts_at = parsed.data.starts_at || null;
  if (parsed.data.ends_at !== undefined) updates.ends_at = parsed.data.ends_at || null;
  if (parsed.data.is_published !== undefined) updates.is_published = parsed.data.is_published;

  if (parsed.data.question_ids) {
    const uniqueQIds = Array.from(new Set(parsed.data.question_ids));
    await admin.from("test_questions").delete().eq("test_id", parsed.data.id);
    await admin.from("test_questions").insert(
      uniqueQIds.map((qid, idx) => ({
        test_id: parsed.data.id,
        question_id: qid,
        question_order: idx + 1,
      }))
    );
    updates.total_questions = uniqueQIds.length;
    if (parsed.data.positive_marks !== undefined) {
      updates.total_marks = Number((uniqueQIds.length * parsed.data.positive_marks).toFixed(2));
    }
  }

  const { data, error: dbErr } = await admin
    .from("tests")
    .update(updates)
    .eq("id", parsed.data.id)
    .select()
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ test: data });
}

export async function DELETE(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Test id is required." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error: dbErr } = await admin.from("tests").delete().eq("id", id);
  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
