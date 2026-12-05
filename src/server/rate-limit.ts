import "server-only";

/**
 * Minimal fixed-window rate limiter kept in process memory.
 * Good enough to blunt password guessing on a single-instance MVP; replace with
 * a shared store (Redis/Postgres) before running multiple instances.
 */
type Bucket = { count: number; resetAt: number };

const globalForLimiter = globalThis as unknown as { __barberosRateLimit?: Map<string, Bucket> };
const buckets = (globalForLimiter.__barberosRateLimit ??= new Map<string, Bucket>());

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) sweep(now);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return { allowed: false, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Clear a key after a successful login so honest users aren't penalised. */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

function sweep(now: number) {
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}
