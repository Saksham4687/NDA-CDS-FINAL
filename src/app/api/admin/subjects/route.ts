import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { sanitizeText } from "@/lib/security";

const SubjectCreateSchema = z.object({
  entity: z.literal("subject"),
  name: z.string().min(2).max(120),
  code: z.string().max(30).optional().nullable(),
  description: z.string().max(500).optional().nullable(),
});

const TopicCreateSchema = z.object({
  entity: z.literal("topic"),
  subject_id: z.string().uuid(),
  unit: z.string().min(1).max(120).default("General"),
  name: z.string().min(2).max(150),
  description: z.string().max(500).optional().nullable(),
});

const PatchSchema = z.object({
  entity: z.enum(["subject", "topic"]),
  id: z.string().uuid(),
  name: z.string().min(2).max(150).optional(),
  code: z.string().max(30).optional().nullable(),
  unit: z.string().max(120).optional(),
  description: z.string().max(500).optional().nullable(),
  is_active: z.boolean().optional(),
});

export async function GET() {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const admin = createAdminClient();
  const [{ data: subjects }, { data: topics }] = await Promise.all([
    admin.from("subjects").select("*").order("name"),
    admin
      .from("topics")
      .select("*, subjects ( name, code )")
      .order("unit")
      .order("name"),
  ]);

  return NextResponse.json({
    subjects: subjects ?? [],
    topics: topics ?? [],
  });
}

export async function POST(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const admin = createAdminClient();

  if (body?.entity === "topic") {
    const parsed = TopicCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid topic fields." },
        { status: 400 }
      );
    }
    const { data, error: dbErr } = await admin
      .from("topics")
      .insert({
        subject_id: parsed.data.subject_id,
        unit: sanitizeText(parsed.data.unit, 120),
        name: sanitizeText(parsed.data.name, 150),
        description: parsed.data.description
          ? sanitizeText(parsed.data.description, 500)
          : null,
      })
      .select("*, subjects ( name, code )")
      .single();

    if (dbErr) {
      return NextResponse.json({ error: dbErr.message }, { status: 400 });
    }
    return NextResponse.json({ topic: data });
  }

  const parsed = SubjectCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid subject fields." },
      { status: 400 }
    );
  }

  const { data, error: dbErr } = await admin
    .from("subjects")
    .insert({
      name: sanitizeText(parsed.data.name, 120),
      code: parsed.data.code ? sanitizeText(parsed.data.code, 30) : null,
      description: parsed.data.description
        ? sanitizeText(parsed.data.description, 500)
        : null,
    })
    .select()
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ subject: data });
}

export async function PATCH(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const table = parsed.data.entity === "topic" ? "topics" : "subjects";
  const updates: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updates.name = sanitizeText(parsed.data.name, 150);
  if (parsed.data.description !== undefined) {
    updates.description = parsed.data.description
      ? sanitizeText(parsed.data.description, 500)
      : null;
  }
  if (parsed.data.is_active !== undefined) updates.is_active = parsed.data.is_active;
  if (parsed.data.entity === "subject" && parsed.data.code !== undefined) {
    updates.code = parsed.data.code ? sanitizeText(parsed.data.code, 30) : null;
  }
  if (parsed.data.entity === "topic" && parsed.data.unit !== undefined) {
    updates.unit = sanitizeText(parsed.data.unit, 120);
  }

  const { data, error: dbErr } = await admin
    .from(table)
    .update(updates)
    .eq("id", parsed.data.id)
    .select()
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const entity = searchParams.get("entity");
  const id = searchParams.get("id");

  if (!id || (entity !== "subject" && entity !== "topic")) {
    return NextResponse.json({ error: "entity and id are required." }, { status: 400 });
  }

  const admin = createAdminClient();
  const table = entity === "topic" ? "topics" : "subjects";
  const { error: dbErr } = await admin.from(table).delete().eq("id", id);

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
