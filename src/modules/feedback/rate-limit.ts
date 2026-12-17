import { createHash } from 'node:crypto';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_BUCKETS = 10_000;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

function checkRateLimit(
  scope: string,
  slug: string,
  clientAddress: string,
  maxSubmissions: number,
  now = Date.now()
): RateLimitResult {
  const addressHash = createHash('sha256').update(clientAddress).digest('hex');
  const key = `${scope}:${slug}:${addressHash}`;
  const current = buckets.get(key);

  if (current && current.resetAt > now) {
    if (current.count >= maxSubmissions) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
      };
    }

    current.count += 1;
    buckets.delete(key);
    buckets.set(key, current);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (current) {
    buckets.delete(key);
  }

  for (const [bucketKey, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(bucketKey);
    }
  }

  if (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey) buckets.delete(oldestKey);
  }

  buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
  return { allowed: true, retryAfterSeconds: 0 };
}

export function checkPublicFeedbackRateLimit(
  slug: string,
  clientAddress: string,
  now = Date.now()
): RateLimitResult {
  return checkRateLimit('feedback', slug, clientAddress, 5, now);
}

export function checkPublicGuestRequestRateLimit(
  slug: string,
  clientAddress: string,
  now = Date.now()
): RateLimitResult {
  return checkRateLimit('guest-request', slug, clientAddress, 10, now);
}
