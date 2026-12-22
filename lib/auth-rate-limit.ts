/**
 * In-memory throttles for POST /api/auth/email-link.
 *
 * Starting points (tune from logs before the flag flip):
 * - 5 requests per IP per 10 minutes
 * - 3 requests per normalized email per hour
 *
 * Per-IP over-limit returns 429 (same convention as the cost-path
 * throttle). Per-email over-limit is not a 429: the route returns the
 * generic 200 so a throttled address is indistinguishable from a sent
 * link.
 *
 * Counters are process-local (Cloud Run max 3 instances), like the
 * existing cost and /api/v1 limiters.
 */
import { createHash } from "node:crypto";

export const EMAIL_LINK_IP_LIMIT = 5;
export const EMAIL_LINK_IP_WINDOW_MS = 10 * 60 * 1000;
export const EMAIL_LINK_COMPLETE_IP_LIMIT = 20;
export const EMAIL_LINK_COMPLETE_IP_WINDOW_MS = 10 * 60 * 1000;
export const SESSION_MINT_IP_LIMIT = 20;
export const SESSION_MINT_IP_WINDOW_MS = 10 * 60 * 1000;
export const EMAIL_LINK_EMAIL_LIMIT = 3;
export const EMAIL_LINK_EMAIL_WINDOW_MS = 60 * 60 * 1000;
/**
 * Floor for POST /api/auth/email-link. 250ms was shorter than typical
 * Identity Toolkit send latency, so denylist/throttle skips returned
 * faster than a real send. That does not leak whether an account
 * exists (Firebase emails any address) but it does leak skip vs send.
 * 800ms is a starting floor covering typical send p95; tune from logs
 * before the flag flip. Sends slower than the floor still run long.
 */
export const EMAIL_LINK_MIN_RESPONSE_MS = 800;
const MAX_BUCKETS = 10_000;

export type AuthRateLimitResult = {
  allowed: boolean;
  count: number;
  retryAfterSec: number;
};

type Bucket = { count: number; resetAt: number };

const ipBuckets = new Map<string, Bucket>();
const completeIpBuckets = new Map<string, Bucket>();
const sessionIpBuckets = new Map<string, Bucket>();
const emailBuckets = new Map<string, Bucket>();

function prune(map: Map<string, Bucket>, now: number): void {
  if (map.size <= MAX_BUCKETS) return;
  for (const [key, bucket] of map) {
    if (bucket.resetAt <= now) map.delete(key);
  }
  while (map.size > MAX_BUCKETS) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) return;
    map.delete(oldest);
  }
}

function consume(
  map: Map<string, Bucket>,
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): AuthRateLimitResult {
  prune(map, now);
  let bucket = map.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    map.set(key, bucket);
  }
  bucket.count += 1;
  const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return {
    allowed: bucket.count <= limit,
    count: bucket.count,
    retryAfterSec,
  };
}

export function hashedEmailRateLimitKey(email: string): string {
  return createHash("sha256").update(email).digest("hex").slice(0, 16);
}

export function consumeEmailLinkIpLimit(
  ip: string,
  now: number = Date.now(),
): AuthRateLimitResult {
  return consume(
    ipBuckets,
    `ip:${ip || "unknown"}`,
    EMAIL_LINK_IP_LIMIT,
    EMAIL_LINK_IP_WINDOW_MS,
    now,
  );
}

export function consumeEmailLinkCompleteIpLimit(
  ip: string,
  now: number = Date.now(),
): AuthRateLimitResult {
  return consume(
    completeIpBuckets,
    `ip:${ip || "unknown"}`,
    EMAIL_LINK_COMPLETE_IP_LIMIT,
    EMAIL_LINK_COMPLETE_IP_WINDOW_MS,
    now,
  );
}

export function consumeSessionMintIpLimit(
  ip: string,
  now: number = Date.now(),
): AuthRateLimitResult {
  return consume(
    sessionIpBuckets,
    `ip:${ip || "unknown"}`,
    SESSION_MINT_IP_LIMIT,
    SESSION_MINT_IP_WINDOW_MS,
    now,
  );
}

export function consumeEmailLinkEmailLimit(
  email: string,
  now: number = Date.now(),
): AuthRateLimitResult {
  return consume(
    emailBuckets,
    `email:${hashedEmailRateLimitKey(email)}`,
    EMAIL_LINK_EMAIL_LIMIT,
    EMAIL_LINK_EMAIL_WINDOW_MS,
    now,
  );
}

export async function padEmailLinkResponse(
  startedAt: number,
  minMs: number = EMAIL_LINK_MIN_RESPONSE_MS,
  now: number = Date.now(),
): Promise<void> {
  const wait = minMs - (now - startedAt);
  if (wait > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

/** Test-only: drop process-local auth rate-limit buckets. */
export function resetAuthRateLimitForTests(): void {
  ipBuckets.clear();
  completeIpBuckets.clear();
  sessionIpBuckets.clear();
  emailBuckets.clear();
}
