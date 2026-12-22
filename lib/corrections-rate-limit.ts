import { NextResponse, type NextRequest } from "next/server";
import { clientIpOrUnknown } from "./client-ip";
import { NO_STORE_CACHE_CONTROL } from "./html-cache-control";

const NO_STORE_HEADERS = { "cache-control": NO_STORE_CACHE_CONTROL } as const;
const MAX_SUBMISSIONS = 5;
const WINDOW_MS = 10 * 60_000;
const MAX_BUCKETS = 5000;
const submissionBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkCorrectionsRateLimit(req: NextRequest): NextResponse | null {
  const now = Date.now();
  if (submissionBuckets.size > MAX_BUCKETS) {
    for (const [key, bucket] of submissionBuckets) {
      if (bucket.resetAt <= now) submissionBuckets.delete(key);
    }
    while (submissionBuckets.size > MAX_BUCKETS) {
      const oldest = submissionBuckets.keys().next().value;
      if (oldest === undefined) break;
      submissionBuckets.delete(oldest);
    }
  }
  const key = clientIpOrUnknown(req);
  let bucket = submissionBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + WINDOW_MS };
    submissionBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count <= MAX_SUBMISSIONS) return null;
  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return NextResponse.json(
    { error: "too many submissions; please try again later" },
    {
      status: 429,
      headers: {
        ...NO_STORE_HEADERS,
        "retry-after": String(retryAfter),
      },
    },
  );
}

/** Test-only helper to clear process-local corrections rate-limit buckets. */
export function resetCorrectionsRateLimitForTests(): void {
  submissionBuckets.clear();
}
