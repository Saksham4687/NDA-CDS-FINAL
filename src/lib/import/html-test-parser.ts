export interface ParsedHtmlMcq {
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: "A" | "B" | "C" | "D";
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topic_name: string | null;
  unit_name: string | null;
}

export interface ParsedHtmlTestResult {
  format: "ndacds_q_array" | "base64_mock_json" | "embedded_json";
  suggestedTitle: string;
  suggestedDescription: string;
  suggestedDurationMinutes: number;
  suggestedPositiveMarks: number;
  suggestedNegativeMarks: number;
  suggestedSubjectHint: string | null;
  questions: ParsedHtmlMcq[];
}

const LETTERS: Array<"A" | "B" | "C" | "D"> = ["A", "B", "C", "D"];

function decodeHtmlEntities(str: string): string {
  return String(str || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&deg;/gi, "°")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

export function htmlToCleanText(html: string): string {
  let s = decodeHtmlEntities(html);
  s = decodeHtmlEntities(s);
  s = s.replace(/<\/tr>/gi, "\n");
  s = s.replace(/<\/td>\s*<td[^>]*>/gi, " | ");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<\/(p|li|div|h\d)>/gi, "\n");
  s = s.replace(/<li[^>]*>/gi, "• ");
  s = s.replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, "[$1]");
  s = s.replace(/<[^>]+>/g, "");
  s = s.replace(/\r/g, "");
  s = s.replace(/[ \t]+\n/g, "\n");
  s = s.replace(/\n{3,}/g, "\n\n");
  s = s.replace(/[ \t]{2,}/g, " ");
  return s.trim();
}

function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8").decode(bytes);
}

function extractBalancedJsonArray(source: string, openBracketIdx: number): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = openBracketIdx; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "[") {
      depth++;
    } else if (ch === "]") {
      depth--;
      if (depth === 0) {
        return source.slice(openBracketIdx, i + 1);
      }
    }
  }
  return null;
}

function inferSubjectHint(title: string): string | null {
  const lower = title.toLowerCase();
  if (lower.includes("english") || lower.includes("vocabulary") || lower.includes("grammar")) {
    return "GAT-ENG";
  }
  if (lower.includes("geography") || lower.includes("climatology")) return "GEO-CLIM";
  if (lower.includes("math") || lower.includes("algebra") || lower.includes("calculus")) {
    return "NDA-MATH";
  }
  if (lower.includes("physics") || lower.includes("optics") || lower.includes("mechanics")) {
    return "GAT-PHY";
  }
  if (lower.includes("chem")) return "GAT-CHEM";
  if (lower.includes("bio") || lower.includes("ecology") || lower.includes("environment")) {
    return "GAT-BIO";
  }
  if (lower.includes("polity") || lower.includes("constitution")) return "POLITY";
  if (lower.includes("history")) return "HISTORY";
  if (lower.includes("econom")) return "ECON";
  if (lower.includes("ssb") || lower.includes("oir")) return "SSB-OIR";
  if (lower.includes("reason") || lower.includes("afcat") || lower.includes("aptitude")) {
    return "AFCAT-REAS";
  }
  if (lower.includes("gk") || lower.includes("general knowledge") || lower.includes("current")) {
    return "GAT-GK";
  }
  return null;
}

function extractTitle(html: string): string {
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = (titleMatch?.[1] || h1Match?.[1] || "Uploaded Mock Test")
    .replace(/^NDACDS\s*\|\s*/i, "")
    .trim();
  return htmlToCleanText(rawTitle) || "Uploaded Mock Test";
}

function extractPassageText(html: string): string {
  const idMatch = html.match(/id=["']passage["'][^>]*>([\s\S]*?)<\/(?:div|section|p)>/i);
  const classMatch = html.match(/class=["'][^"']*passage[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section|p)>/i);
  const raw = idMatch?.[1] || classMatch?.[1] || "";
  const cleaned = htmlToCleanText(raw);
  // Ignore tiny template strings like placeholder expressions
  if (!cleaned || cleaned.includes("${") || cleaned.length < 30) return "";
  return cleaned;
}

/**
 * Parses uploaded NDACDS HTML mock test files (`const Q = [...]`, `var base64Data = "..."`,
 * or embedded JSON MCQs) into normalized questions and test metadata.
 */
export function parseHtmlMockTest(rawHtml: string): ParsedHtmlTestResult {
  const html = rawHtml.trim();
  if (!html) {
    throw new Error("The uploaded HTML content is empty.");
  }

  // Format 1: NDACDS single-file HTML mock (`const Q = [...]`)
  const qAssignMatch = html.match(/(?:const|let|var)\s+Q\s*=\s*\[/);
  if (qAssignMatch && qAssignMatch.index !== undefined) {
    const bracketStart = html.indexOf("[", qAssignMatch.index);
    const jsonText = bracketStart >= 0 ? extractBalancedJsonArray(html, bracketStart) : null;
    if (!jsonText) {
      throw new Error("Detected 'const Q = [' block, but could not parse the question array cleanly.");
    }

    const rawItems = JSON.parse(jsonText) as Array<{
      q?: string;
      o?: string[];
      a?: number | string;
      e?: string;
      topic?: string;
      unit?: string;
      difficulty?: string;
    }>;

    const passageText = extractPassageText(html);
    const title = extractTitle(html);

    const parsedQuestions: ParsedHtmlMcq[] = rawItems
      .filter((item) => item && item.q && Array.isArray(item.o) && item.o.length >= 4)
      .map((item) => {
        let qText = htmlToCleanText(String(item.q || ""));
        const lowerQ = qText.toLowerCase();
        if (
          passageText &&
          (lowerQ.includes("according to the passage") ||
            lowerQ.includes("in the passage") ||
            lowerQ.includes("ecopsychology") ||
            lowerQ.includes("above passage"))
        ) {
          qText = `Passage context: ${passageText}\n\n${qText}`;
        }

        const ansIndex =
          typeof item.a === "number"
            ? item.a
            : LETTERS.indexOf(String(item.a || "A").toUpperCase() as "A" | "B" | "C" | "D");
        const correctOption = LETTERS[ansIndex >= 0 && ansIndex < 4 ? ansIndex : 0];
        const diff =
          item.difficulty === "Easy" || item.difficulty === "Hard" ? item.difficulty : "Medium";

        return {
          question_text: qText,
          option_a: htmlToCleanText(String(item.o?.[0] || "Option A")),
          option_b: htmlToCleanText(String(item.o?.[1] || "Option B")),
          option_c: htmlToCleanText(String(item.o?.[2] || "Option C")),
          option_d: htmlToCleanText(String(item.o?.[3] || "Option D")),
          correct_option: correctOption,
          explanation: htmlToCleanText(String(item.e || "")),
          difficulty: diff,
          topic_name: item.topic ? htmlToCleanText(item.topic) : null,
          unit_name: item.unit ? htmlToCleanText(item.unit) : null,
        };
      });

    if (parsedQuestions.length === 0) {
      throw new Error("No valid 4-option MCQs were found inside the Q array.");
    }

    // Attempt to read duration / positive / negative marks from inline script/stats
    const minsMatch = html.match(/(\d+)\s*Minutes/i);
    const posMatch = html.match(/RIGHT_MARK\s*=\s*([\d./]+)/i);
    const negMatch = html.match(/WRONG_PENALTY\s*=\s*([\d./]+)/i);

    const evalFraction = (expr: string | undefined, fallback: number): number => {
      if (!expr) return fallback;
      const parts = expr.split("/");
      if (parts.length === 2 && Number(parts[1])) {
        return Number((Number(parts[0]) / Number(parts[1])).toFixed(2));
      }
      const num = Number(expr);
      return Number.isFinite(num) && num > 0 ? Number(num.toFixed(2)) : fallback;
    };

    const suggestedDurationMinutes = minsMatch
      ? Math.max(5, Number(minsMatch[1]))
      : parsedQuestions.length >= 100
      ? 120
      : Math.max(10, parsedQuestions.length);

    return {
      format: "ndacds_q_array",
      suggestedTitle: title,
      suggestedDescription: `Imported HTML mock test (${parsedQuestions.length} MCQs) formatted for NDACDS online exam mode.`,
      suggestedDurationMinutes,
      suggestedPositiveMarks: evalFraction(posMatch?.[1], parsedQuestions.length >= 100 ? 0.83 : 2),
      suggestedNegativeMarks: evalFraction(negMatch?.[1], parsedQuestions.length >= 100 ? 0.28 : 0.66),
      suggestedSubjectHint: inferSubjectHint(title),
      questions: parsedQuestions,
    };
  }

  // Format 2: Base64 Testbook / Bilingual CBT HTML (`var base64Data = "..."`)
  const b64Match = html.match(/(?:var|let|const)\s+base64Data\s*=\s*["']([^"']+)["']/);
  if (b64Match?.[1]) {
    const decoded = decodeBase64Utf8(b64Match[1]);
    const json = JSON.parse(decoded) as {
      data?: {
        title?: string;
        duration?: number;
        totalMarks?: number;
        sections?: Array<{
          title?: string;
          questions?: Array<{
            _id: string;
            en?: { value?: string; options?: Array<{ value?: string }> };
            globalConcept?: Array<{ st?: { title?: string }; t?: { title?: string } }>;
            tags?: string[];
          }>;
        }>;
      };
      phantomSolutions?: Record<
        string,
        {
          correctOption?: string | number;
          sol?: { en?: { value?: string } };
        }
      >;
    };

    const sections = json.data?.sections ?? [];
    const solutions = json.phantomSolutions ?? {};
    const rawQuestions = sections.flatMap((s) => s.questions ?? []);
    const title = htmlToCleanText(json.data?.title || extractTitle(html));

    const parsedQuestions: ParsedHtmlMcq[] = rawQuestions
      .filter((q) => q?.en?.value && Array.isArray(q.en.options) && q.en.options.length >= 4)
      .map((q) => {
        const sol = solutions[q._id] || {};
        const optIdx = Number(sol.correctOption || 1) - 1;
        const correctOption = LETTERS[optIdx >= 0 && optIdx < 4 ? optIdx : 0];
        const opts = q.en?.options ?? [];
        const topic = q.globalConcept?.[0]?.st?.title || q.tags?.[0] || null;
        const unit = q.globalConcept?.[0]?.t?.title || null;

        return {
          question_text: htmlToCleanText(q.en?.value || ""),
          option_a: htmlToCleanText(opts[0]?.value || "Option A"),
          option_b: htmlToCleanText(opts[1]?.value || "Option B"),
          option_c: htmlToCleanText(opts[2]?.value || "Option C"),
          option_d: htmlToCleanText(opts[3]?.value || "Option D"),
          correct_option: correctOption,
          explanation: htmlToCleanText(sol.sol?.en?.value || "").slice(0, 1800),
          difficulty: "Medium",
          topic_name: topic ? htmlToCleanText(topic).slice(0, 140) : null,
          unit_name: unit ? htmlToCleanText(unit).slice(0, 140) : null,
        };
      });

    if (parsedQuestions.length === 0) {
      throw new Error("Base64 test payload decoded, but no 4-option MCQs were found.");
    }

    const totalMarks = Number(json.data?.totalMarks || parsedQuestions.length * 2);
    const posMarks = Number((totalMarks / parsedQuestions.length).toFixed(2)) || 2;
    const negMarks = Number((posMarks / 3).toFixed(2));
    const duration = json.data?.duration
      ? Math.max(5, Math.round(json.data.duration / 60) || json.data.duration)
      : Math.max(10, parsedQuestions.length);

    return {
      format: "base64_mock_json",
      suggestedTitle: title,
      suggestedDescription: `Imported HTML mock test (${parsedQuestions.length} MCQs) with solutions.`,
      suggestedDurationMinutes: duration > 360 ? 60 : duration,
      suggestedPositiveMarks: posMarks,
      suggestedNegativeMarks: negMarks,
      suggestedSubjectHint: inferSubjectHint(title),
      questions: parsedQuestions,
    };
  }

  // Format 3: Embedded <script type="application/json"> inside HTML
  const scriptJsonMatch = html.match(
    /<script[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (scriptJsonMatch?.[1]) {
    const parsed = JSON.parse(scriptJsonMatch[1]);
    const arr = (Array.isArray(parsed) ? parsed : parsed?.questions) as Array<
      Record<string, unknown>
    >;
    if (Array.isArray(arr) && arr.length > 0) {
      const title = extractTitle(html);
      const parsedQuestions: ParsedHtmlMcq[] = arr
        .filter((item) => item && (item.question || item.question_text || item.q))
        .map((item) => {
          const opts = (item.options || {}) as Record<string, string>;
          const optArr = Array.isArray(item.o) ? item.o : [];
          const ansRaw = String(
            item.correct_option || item.correct_answer || item.a || "A"
          ).toUpperCase();
          const ansNum = Number(ansRaw);
          const correctOption = LETTERS.includes(ansRaw as "A" | "B" | "C" | "D")
            ? (ansRaw as "A" | "B" | "C" | "D")
            : Number.isInteger(ansNum) && ansNum >= 0 && ansNum <= 3
            ? LETTERS[ansNum]
            : "A";

          return {
            question_text: htmlToCleanText(
              String(item.question || item.question_text || item.q || "")
            ),
            option_a: htmlToCleanText(String(item.option_a || opts.A || optArr[0] || "")),
            option_b: htmlToCleanText(String(item.option_b || opts.B || optArr[1] || "")),
            option_c: htmlToCleanText(String(item.option_c || opts.C || optArr[2] || "")),
            option_d: htmlToCleanText(String(item.option_d || opts.D || optArr[3] || "")),
            correct_option: correctOption,
            explanation: htmlToCleanText(String(item.explanation || item.e || "")),
            difficulty: "Medium" as const,
            topic_name: item.topic ? String(item.topic) : null,
            unit_name: item.unit ? String(item.unit) : null,
          };
        })
        .filter((q) => q.question_text && q.option_a && q.option_b && q.option_c && q.option_d);

      if (parsedQuestions.length > 0) {
        return {
          format: "embedded_json",
          suggestedTitle: title,
          suggestedDescription: `Imported HTML test (${parsedQuestions.length} MCQs).`,
          suggestedDurationMinutes: Math.max(10, parsedQuestions.length),
          suggestedPositiveMarks: 2,
          suggestedNegativeMarks: 0.66,
          suggestedSubjectHint: inferSubjectHint(title),
          questions: parsedQuestions,
        };
      }
    }
  }

  // Detect incomplete draft HTML explicitly (e.g., pending verification drafts without options)
  if (
    html.toLowerCase().includes("options and answer pending verification") ||
    /<section>\s*<h2>Question\s+\d+/i.test(html)
  ) {
    throw new Error(
      "This HTML appears to be a question draft without A/B/C/D options or an answer key ('Options and answer pending verification'). Upload an HTML mock test that includes full options and answer keys (like the NDACDS 'const Q=[...]' or 'base64Data' HTML formats)."
    );
  }

  throw new Error(
    "Unsupported HTML test format. Expected an HTML file containing 'const Q = [...]' (NDACDS format), 'var base64Data = \"...\"' (CBT format), or a <script type=\"application/json\"> questions block."
  );
}
