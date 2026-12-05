import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No image file provided." }, { status: 400 });
  }

  const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json(
      { error: "Only PNG, JPEG, WEBP, and GIF images are allowed." },
      { status: 400 }
    );
  }

  if (file.size > 4 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Image must be 4 MB or smaller." },
      { status: 400 }
    );
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const filePath = `announcements/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const admin = createAdminClient();
  const { error: uploadError } = await admin.storage
    .from("portal-assets")
    .upload(filePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: urlData } = admin.storage.from("portal-assets").getPublicUrl(filePath);
  return NextResponse.json({ url: urlData.publicUrl });
}
