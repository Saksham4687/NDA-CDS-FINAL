interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAfterSeconds: number;
}

/**
 * Sliding-window rate limiter per IP + route key.
 */
export function checkRateLimit(
  key: string,
  maxRequests = 30,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  const existing = rateLimitStore.get(key);

  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      resetAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  existing.count += 1;
  rateLimitStore.set(key, existing);

  const remaining = Math.max(0, maxRequests - existing.count);
  const resetAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  return {
    allowed: existing.count <= maxRequests,
    remaining,
    resetAfterSeconds,
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") || "unknown";
}

interface FailureLockoutEntry {
  failures: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

const failureLockoutStore = new Map<string, FailureLockoutEntry>();

export interface FailureLockoutStatus {
  locked: boolean;
  failures: number;
  remainingAttempts: number;
  retryAfterSeconds: number;
}

/**
 * Inspects whether a key (e.g., admin login IP) is currently locked out after repeated failures.
 */
export function getFailureLockout(
  key: string,
  maxFailures = 5,
  windowMs = 5 * 60_000
): FailureLockoutStatus {
  const now = Date.now();
  const entry = failureLockoutStore.get(key);
  if (!entry) {
    return { locked: false, failures: 0, remainingAttempts: maxFailures, retryAfterSeconds: 0 };
  }
  if (entry.lockedUntil > now) {
    return {
      locked: true,
      failures: entry.failures,
      remainingAttempts: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
    };
  }
  if (now - entry.lastAttemptAt > windowMs || entry.lockedUntil > 0) {
    failureLockoutStore.delete(key);
    return { locked: false, failures: 0, remainingAttempts: maxFailures, retryAfterSeconds: 0 };
  }
  return {
    locked: false,
    failures: entry.failures,
    remainingAttempts: Math.max(0, maxFailures - entry.failures),
    retryAfterSeconds: 0,
  };
}

/**
 * Records a failed attempt and enforces a lockout once maxFailures is reached.
 */
export function recordFailureAttempt(
  key: string,
  maxFailures = 5,
  lockoutMs = 5 * 60_000
): FailureLockoutStatus {
  const now = Date.now();
  const prev = getFailureLockout(key, maxFailures, lockoutMs);
  const nextFailures = prev.failures + 1;
  const lockedUntil = nextFailures >= maxFailures ? now + lockoutMs : 0;

  failureLockoutStore.set(key, {
    failures: nextFailures,
    lockedUntil,
    lastAttemptAt: now,
  });

  return {
    locked: lockedUntil > now,
    failures: nextFailures,
    remainingAttempts: Math.max(0, maxFailures - nextFailures),
    retryAfterSeconds: lockedUntil > now ? Math.ceil(lockoutMs / 1000) : 0,
  };
}

/**
 * Clears recorded failures after a successful login.
 */
export function clearFailureAttempts(key: string): void {
  failureLockoutStore.delete(key);
}
