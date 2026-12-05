import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { AiProviderError, generateMcqsWithAi } from "@/lib/ai/mcq-generator";

const GenerateSchema = z.object({
  subjectId: z.string().uuid(),
  unit: z.string().max(120).optional().default(""),
  topic: z.string().max(150).optional().default(""),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  count: z.number().int().min(1).max(90),
  referenceText: z.string().max(4000).optional().default(""),
  provider: z.enum(["groq", "gemini"]).optional(),
});

export async function POST(request: Request) {
  const { profile, error } = await requireApiAdmin();
  if (error) return error;

  const limit = checkRateLimit(`admin-ai:${profile.id}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Admin AI rate limit reached. Retry in ${limit.resetAfterSeconds}s.`,
        code: "RATE_LIMIT",
      },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = GenerateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid generation parameters." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const [{ data: subject }, { data: settings }, { data: hashRows }] = await Promise.all([
    admin.from("subjects").select("id, name").eq("id", parsed.data.subjectId).single(),
    admin.from("admin_settings").select("ai_provider").eq("id", 1).single(),
    admin
      .from("questions")
      .select("question_hash")
      .eq("subject_id", parsed.data.subjectId),
  ]);

  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const existingHashes = new Set<string>((hashRows ?? []).map((r) => r.question_hash));
  const selectedProvider =
    parsed.data.provider ||
    (settings?.ai_provider === "gemini" ? "gemini" : "groq");

  try {
    const result = await generateMcqsWithAi({
      provider: selectedProvider,
      subject: subject.name,
      unit: parsed.data.unit,
      topic: parsed.data.topic,
      difficulty: parsed.data.difficulty,
      count: parsed.data.count,
      referenceText: parsed.data.referenceText,
      existingHashes,
    });

    return NextResponse.json({
      providerUsed: result.providerUsed,
      questions: result.questions,
      duplicatesSkipped: result.duplicatesSkipped,
    });
  } catch (err) {
    if (err instanceof AiProviderError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          provider: err.provider,
          alternateProvider: err.alternateProvider,
        },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error during AI question generation." },
      { status: 500 }
    );
  }
}
