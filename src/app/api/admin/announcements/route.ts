import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { sanitizeText, validateSafeHttpUrl } from "@/lib/security";

const CreateAnnouncementSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().min(5).max(3000),
  image_url: z.string().optional().nullable(),
  is_important: z.boolean().default(false),
  is_published: z.boolean().default(true),
  published_at: z.string().optional(),
  scheduled_for: z.string().optional().nullable(),
});

const PatchAnnouncementSchema = CreateAnnouncementSchema.partial().extend({
  id: z.string().uuid(),
});

export async function GET() {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const admin = createAdminClient();
  const { data, error: dbErr } = await admin
    .from("announcements")
    .select("*")
    .order("published_at", { ascending: false });

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 500 });
  }
  return NextResponse.json({ announcements: data ?? [] });
}

export async function POST(request: Request) {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = CreateAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid announcement fields." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data, error: dbErr } = await admin
    .from("announcements")
    .insert({
      title: sanitizeText(parsed.data.title, 200),
      description: sanitizeText(parsed.data.description, 3000),
      image_url: validateSafeHttpUrl(parsed.data.image_url),
      is_important: parsed.data.is_important,
      is_published: parsed.data.is_published,
      published_at: parsed.data.published_at || new Date().toISOString(),
      scheduled_for: parsed.data.scheduled_for || null,
      created_by: profile.id,
    })
    .select()
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ announcement: data });
}

export async function PATCH(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = PatchAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const updates: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updates.title = sanitizeText(parsed.data.title, 200);
  if (parsed.data.description !== undefined) {
    updates.description = sanitizeText(parsed.data.description, 3000);
  }
  if (parsed.data.image_url !== undefined) {
    updates.image_url = validateSafeHttpUrl(parsed.data.image_url);
  }
  if (parsed.data.is_important !== undefined) updates.is_important = parsed.data.is_important;
  if (parsed.data.is_published !== undefined) updates.is_published = parsed.data.is_published;
  if (parsed.data.published_at !== undefined) updates.published_at = parsed.data.published_at;
  if (parsed.data.scheduled_for !== undefined) {
    updates.scheduled_for = parsed.data.scheduled_for || null;
  }

  const { data, error: dbErr } = await admin
    .from("announcements")
    .update(updates)
    .eq("id", parsed.data.id)
    .select()
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ announcement: data });
}

export async function DELETE(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Announcement id is required." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error: dbErr } = await admin.from("announcements").delete().eq("id", id);
  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
