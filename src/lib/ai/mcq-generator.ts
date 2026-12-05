import { z } from "zod";
import { normalizeQuestionHash, sanitizeText } from "@/lib/security";
import type { AiProvider, DifficultyLevel } from "@/types/database";

const GeneratedMcqItemSchema = z.object({
  question: z.string().min(10).max(1500),
  options: z.object({
    A: z.string().min(1).max(500),
    B: z.string().min(1).max(500),
    C: z.string().min(1).max(500),
    D: z.string().min(1).max(500),
  }),
  correct_answer: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().min(3).max(1500),
  subject: z.string().optional(),
  topic: z.string().optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).optional(),
});

const GeneratedMcqResponseSchema = z.union([
  z.array(GeneratedMcqItemSchema),
  z.object({
    questions: z.array(GeneratedMcqItemSchema),
  }),
]);

export interface GeneratedMcq {
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correct_answer: "A" | "B" | "C" | "D";
  explanation: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  question_hash: string;
}

export class AiProviderError extends Error {
  code: "MISSING_KEY" | "RATE_LIMIT" | "PROVIDER_ERROR" | "VALIDATION_ERROR";
  provider: AiProvider;
  alternateProvider: AiProvider;
  status: number;

  constructor(
    message: string,
    code: "MISSING_KEY" | "RATE_LIMIT" | "PROVIDER_ERROR" | "VALIDATION_ERROR",
    provider: AiProvider,
    status = 500
  ) {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
    this.provider = provider;
    this.alternateProvider = provider === "groq" ? "gemini" : "groq";
    this.status = status;
  }
}

export interface GenerateMcqInput {
  provider?: AiProvider;
  subject: string;
  unit?: string;
  topic?: string;
  difficulty: DifficultyLevel;
  count: number;
  referenceText?: string;
  existingHashes?: Set<string>;
}

const GROQ_FALLBACK_MODELS = [
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
];

function buildPrompt(
  input: GenerateMcqInput,
  batchCount: number,
  avoidQuestions: string[] = []
): string {
  const safeSubject = sanitizeText(input.subject, 120);
  const safeUnit = input.unit ? sanitizeText(input.unit, 120) : "General";
  const safeTopic = input.topic ? sanitizeText(input.topic, 150) : "Core Concepts";
  const safeReference = input.referenceText
    ? `\nReference syllabus / study material:\n"""\n${sanitizeText(input.referenceText, 3500)}\n"""\n`
    : "";
  const avoidBlock =
    avoidQuestions.length > 0
      ? `\nDo NOT repeat or closely paraphrase any of these already-generated questions:\n- ${avoidQuestions
          .slice(-20)
          .map((q) => q.slice(0, 140))
          .join("\n- ")}\n`
      : "";

  return `You are an expert academic question setter for NDACDS (NDA, CDS, AFCAT, CAPF, SSB, ICG competitive examinations).
Generate exactly ${batchCount} unique, academically rigorous multiple-choice questions (MCQs).

Parameters:
- Subject: ${safeSubject}
- Unit / Chapter: ${safeUnit}
- Topic: ${safeTopic}
- Difficulty: ${input.difficulty}
${safeReference}${avoidBlock}
Strict Output Rules:
1. Return ONLY valid JSON matching this exact structure:
{
  "questions": [
    {
      "question": "Clear unambiguous question text?",
      "options": {
        "A": "Option A text",
        "B": "Option B text",
        "C": "Option C text",
        "D": "Option D text"
      },
      "correct_answer": "A",
      "explanation": "Concise 1-2 sentence explanation of why the answer is correct.",
      "subject": "${safeSubject}",
      "topic": "${safeTopic}",
      "difficulty": "${input.difficulty}"
    }
  ]
}
2. Every question MUST have 4 distinct options (A, B, C, D) and exactly ONE unambiguously correct answer ("A", "B", "C", or "D").
3. Do NOT repeat concepts or questions. Do NOT include markdown code fences or extra commentary outside the JSON object.`;
}

function extractJsonPayload(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  let candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  // Strip reasoning tags if a model emits <think>...</think>
  candidate = candidate.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  const firstBrace = candidate.indexOf("{");
  const firstBracket = candidate.indexOf("[");
  if (firstBrace > 0 && (firstBracket === -1 || firstBrace < firstBracket)) {
    const lastBrace = candidate.lastIndexOf("}");
    if (lastBrace > firstBrace) candidate = candidate.slice(firstBrace, lastBrace + 1);
  } else if (firstBracket > 0) {
    const lastBracket = candidate.lastIndexOf("]");
    if (lastBracket > firstBracket) candidate = candidate.slice(firstBracket, lastBracket + 1);
  }

  return JSON.parse(candidate);
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getAvailableGroqModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const ids: string[] = Array.isArray(data?.data)
      ? data.data.map((m: { id: string }) => m.id).filter(Boolean)
      : [];
    return ids.filter(
      (id) =>
        !id.includes("whisper") &&
        !id.includes("orpheus") &&
        !id.includes("prompt-guard") &&
        !id.includes("safeguard")
    );
  } catch {
    return [];
  }
}

async function callGroq(prompt: string): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new AiProviderError(
      "GROQ_API_KEY is not configured on the server. Add it to your environment or switch to Gemini.",
      "MISSING_KEY",
      "groq",
      503
    );
  }

  const configuredModel = process.env.GROQ_MODEL?.trim();
  const candidateModels = Array.from(
    new Set([
      ...(configuredModel ? [configuredModel] : []),
      ...GROQ_FALLBACK_MODELS,
    ])
  );

  // If the first attempt hits a model-not-found error, discover live models from Groq
  let liveModelsChecked = false;
  let lastError: AiProviderError | null = null;

  for (let mIdx = 0; mIdx < candidateModels.length; mIdx++) {
    const model = candidateModels[mIdx];
    const supportsJsonObject = !model.includes("qwen");

    for (let attempt = 0; attempt < 2; attempt++) {
      const bodyPayload: Record<string, unknown> = {
        model,
        temperature: 0.4,
        max_tokens: 4096,
        messages: [
          {
            role: "system",
            content:
              "You generate strictly valid JSON academic MCQ datasets without extra text.",
          },
          { role: "user", content: prompt },
        ],
      };
      if (supportsJsonObject) {
        bodyPayload.response_format = { type: "json_object" };
      }

      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(bodyPayload),
      });

      if (response.status === 429) {
        if (attempt < 1) {
          await sleep(1200);
          continue;
        }
        lastError = new AiProviderError(
          "Groq API rate limit reached. Switching model or provider recommended.",
          "RATE_LIMIT",
          "groq",
          429
        );
        break; // try next fallback model
      }

      if (response.status === 404 || response.status === 400) {
        if (!liveModelsChecked) {
          liveModelsChecked = true;
          const live = await getAvailableGroqModels(apiKey);
          for (const lm of live) {
            if (!candidateModels.includes(lm)) candidateModels.push(lm);
          }
        }
        lastError = new AiProviderError(
          `Groq model ${model} unavailable (${response.status}).`,
          "PROVIDER_ERROR",
          "groq",
          502
        );
        break; // move to next model
      }

      if (!response.ok) {
        if (response.status >= 500 && attempt < 1) {
          await sleep(800);
          continue;
        }
        lastError = new AiProviderError(
          `Groq API error (${response.status}). Check your GROQ_API_KEY or switch provider.`,
          "PROVIDER_ERROR",
          "groq",
          502
        );
        break;
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content === "string" && content.trim()) {
        return content;
      }

      lastError = new AiProviderError(
        "Groq returned an empty response.",
        "VALIDATION_ERROR",
        "groq",
        502
      );
    }
  }

  throw (
    lastError ||
    new AiProviderError(
      "Groq request failed across available models.",
      "PROVIDER_ERROR",
      "groq",
      502
    )
  );
}

async function callGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiProviderError(
      "GEMINI_API_KEY is not configured on the server. Add it to your environment or switch to Groq.",
      "MISSING_KEY",
      "gemini",
      503
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
        },
      }),
    });

    if (response.status === 429) {
      if (attempt < 2) {
        await sleep(1000 * Math.pow(2, attempt));
        continue;
      }
      throw new AiProviderError(
        "Google Gemini API rate limit reached. Switch provider to Groq or retry shortly.",
        "RATE_LIMIT",
        "gemini",
        429
      );
    }

    if (!response.ok) {
      if (response.status >= 500 && attempt < 2) {
        await sleep(800 * Math.pow(2, attempt));
        continue;
      }
      throw new AiProviderError(
        `Gemini API error (${response.status}). Check your GEMINI_API_KEY or switch provider.`,
        "PROVIDER_ERROR",
        "gemini",
        502
      );
    }

    const data = await response.json();
    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof content !== "string" || !content.trim()) {
      throw new AiProviderError("Gemini returned an empty response.", "VALIDATION_ERROR", "gemini", 502);
    }
    return content;
  }

  throw new AiProviderError("Gemini request failed after retries.", "PROVIDER_ERROR", "gemini", 502);
}

async function generateSingleBatch(
  provider: AiProvider,
  input: GenerateMcqInput,
  batchCount: number,
  seenHashes: Set<string>,
  avoidQuestions: string[]
): Promise<{ questions: GeneratedMcq[]; duplicatesSkipped: number; providerUsed: AiProvider }> {
  const prompt = buildPrompt(input, batchCount, avoidQuestions);

  let usedProvider: AiProvider = provider;
  let rawText: string;

  try {
    rawText = provider === "gemini" ? await callGemini(prompt) : await callGroq(prompt);
  } catch (err) {
    // Automatic cross-provider fallback if the alternate API key is configured
    const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
    const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
    if (provider === "groq" && hasGemini) {
      usedProvider = "gemini";
      rawText = await callGemini(prompt);
    } else if (provider === "gemini" && hasGroq) {
      usedProvider = "groq";
      rawText = await callGroq(prompt);
    } else {
      throw err;
    }
  }

  let parsedJson: unknown;
  try {
    parsedJson = extractJsonPayload(rawText);
  } catch {
    throw new AiProviderError(
      "AI returned malformed JSON. Please try generating again.",
      "VALIDATION_ERROR",
      usedProvider,
      502
    );
  }

  const validated = GeneratedMcqResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiProviderError(
      "AI response failed MCQ schema validation. Please regenerate.",
      "VALIDATION_ERROR",
      usedProvider,
      502
    );
  }

  const rawItems = Array.isArray(validated.data) ? validated.data : validated.data.questions;
  const deduplicated: GeneratedMcq[] = [];
  let duplicatesSkipped = 0;

  for (const item of rawItems) {
    const question = sanitizeText(item.question, 1500);
    const optA = sanitizeText(item.options.A, 500);
    const optB = sanitizeText(item.options.B, 500);
    const optC = sanitizeText(item.options.C, 500);
    const optD = sanitizeText(item.options.D, 500);

    const uniqueOpts = new Set([
      optA.toLowerCase(),
      optB.toLowerCase(),
      optC.toLowerCase(),
      optD.toLowerCase(),
    ]);
    if (uniqueOpts.size < 4) {
      duplicatesSkipped++;
      continue;
    }

    const hash = normalizeQuestionHash(question);
    if (seenHashes.has(hash)) {
      duplicatesSkipped++;
      continue;
    }

    seenHashes.add(hash);
    deduplicated.push({
      question,
      options: { A: optA, B: optB, C: optC, D: optD },
      correct_answer: item.correct_answer,
      explanation: sanitizeText(item.explanation, 1500),
      subject: sanitizeText(item.subject || input.subject, 120),
      topic: sanitizeText(item.topic || input.topic || "General", 150),
      difficulty: item.difficulty || input.difficulty,
      question_hash: hash,
    });
  }

  return { questions: deduplicated, duplicatesSkipped, providerUsed: usedProvider };
}

export async function generateMcqsWithAi(input: GenerateMcqInput): Promise<{
  providerUsed: AiProvider;
  questions: GeneratedMcq[];
  duplicatesSkipped: number;
}> {
  const targetCount = Math.min(90, Math.max(1, input.count));
  const preferredProvider: AiProvider =
    input.provider || (process.env.AI_PROVIDER === "gemini" ? "gemini" : "groq");

  const seenHashes = new Set<string>(input.existingHashes ?? []);
  const collected: GeneratedMcq[] = [];
  let totalDuplicates = 0;
  let lastProviderUsed = preferredProvider;
  const maxBatchSize = 15;
  const maxIterations = Math.ceil(targetCount / maxBatchSize) + 2;

  for (let i = 0; i < maxIterations && collected.length < targetCount; i++) {
    const needed = Math.min(maxBatchSize, targetCount - collected.length);
    const batch = await generateSingleBatch(
      preferredProvider,
      input,
      needed,
      seenHashes,
      collected.map((q) => q.question)
    );
    lastProviderUsed = batch.providerUsed;
    collected.push(...batch.questions);
    totalDuplicates += batch.duplicatesSkipped;
  }

  return {
    providerUsed: lastProviderUsed,
    questions: collected.slice(0, targetCount),
    duplicatesSkipped: totalDuplicates,
  };
}
