import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 20)));

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const { data, error } = await admin
    .from("announcements")
    .select("id, title, description, image_url, is_important, published_at, scheduled_for")
    .eq("is_published", true)
    .or(`scheduled_for.is.null,scheduled_for.lte.${nowIso}`)
    .order("is_important", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(limit);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ announcements: data ?? [] });
}
