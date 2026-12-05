import crypto from "node:crypto";

/**
 * Strips control characters and collapses excessive whitespace.
 */
export function sanitizeText(value: string, maxLength = 4000): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

/**
 * Computes a deterministic hash for a question text to prevent duplicates.
 */
export function normalizeQuestionHash(questionText: string): string {
  const normalized = questionText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

/**
 * Validates that a URL is strictly http://, https://, or a safe local /uploads/ path.
 */
export function validateSafeHttpUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("/uploads/") && !trimmed.includes("..")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
