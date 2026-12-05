import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { finalizeTestAttempt } from "@/lib/exam-engine";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const isAutoSubmit = Boolean(body?.autoSubmit);

  try {
    const result = await finalizeTestAttempt(id, profile.id, isAutoSubmit);
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit test." },
      { status: 400 }
    );
  }
}
