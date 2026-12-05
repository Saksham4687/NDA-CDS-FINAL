import crypto from "node:crypto";
import { cookies } from "next/headers";

export const LOCAL_SESSION_COOKIE = "ndacds_session";

function getSigningSecret(): string {
  return (
    process.env.LOCAL_AUTH_SECRET ||
    process.env.GROQ_API_KEY ||
    "ndacds-local-dev-secret-rivexta-2026"
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export interface LocalSessionPayload {
  userId: string;
  role: "student" | "admin";
  exp: number;
}

export function signLocalSessionToken(
  payload: Omit<LocalSessionPayload, "exp">,
  ttlSeconds = 7 * 24 * 60 * 60
): string {
  const fullPayload: LocalSessionPayload = {
    ...payload,
    exp: Date.now() + ttlSeconds * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyLocalSessionToken(token: string | undefined | null): LocalSessionPayload | null {
  if (!token) return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx === -1) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as LocalSessionPayload;
    if (!parsed.userId || !parsed.role || typeof parsed.exp !== "number") {
      return null;
    }
    if (parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getLocalSessionFromCookies(): Promise<LocalSessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  return verifyLocalSessionToken(raw);
}
