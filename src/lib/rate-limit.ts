import "server-only";

const hits = new Map<string, number[]>();

/**
 * Small in-memory sliding-window limiter for public forms. It is per server instance,
 * which is enough to stop accidental double submits and naive scripts.
 */
export function rateLimit(key: string, limit = 5, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

/** Forget the attempts for a key (e.g. after a successful code, or when the sign-in starts over). */
export function resetRateLimit(key: string): void {
  hits.delete(key);
}
