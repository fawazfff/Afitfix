import { createHash, timingSafeEqual } from "node:crypto";

export const WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES = 5;

type Entry = { count: number; resetAt: number };

/** Best-effort, per-instance failure throttle keyed by client IP. */
export function createRateLimiter(max = MAX_FAILURES, windowMs = WINDOW_MS, now = () => Date.now()) {
  const failures = new Map<string, Entry>();
  return {
    isLimited(key: string) {
      const entry = failures.get(key);
      if (!entry) return false;
      if (entry.resetAt < now()) {
        failures.delete(key);
        return false;
      }
      return entry.count >= max;
    },
    recordFailure(key: string) {
      const entry = failures.get(key);
      if (!entry || entry.resetAt < now()) failures.set(key, { count: 1, resetAt: now() + windowMs });
      else entry.count += 1;
    },
    reset(key: string) {
      failures.delete(key);
    },
  };
}

/** Hash first so both buffers have equal length, then compare in constant time. */
export function safeEqual(a: unknown, b: string) {
  if (typeof a !== "string") return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}
