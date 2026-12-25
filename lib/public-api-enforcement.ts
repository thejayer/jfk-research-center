import { errorResponse } from "./api-v1";
import { readTrustedClientIp } from "./client-ip";
import {
  findPublicApiEndpointPolicy,
  type PublicApiEndpointPolicy,
  type PublicApiRateWindow,
} from "./public-api-access";
import { timingSafeEqualString } from "./timing-safe";

export type PublicApiKeyStatus = "active" | "paused" | "revoked";

export type PublicApiKeyRecord = {
  keyId: string;
  status: PublicApiKeyStatus;
  tier: "researcher" | "partner" | "internal";
};

export type PublicApiCounterResult = {
  count: number;
  resetAt: number;
};

export type PublicApiEnforcementStore = {
  lookupApiKey(rawKey: string): Promise<PublicApiKeyRecord | null>;
  incrementCounter(
    bucket: string,
    window: PublicApiRateWindow,
    now: number,
  ): Promise<PublicApiCounterResult>;
};

export type PublicApiEnforcementResult =
  | {
      ok: true;
      keyRecord: PublicApiKeyRecord | null;
      rateLimit: PublicApiCounterResult | null;
    }
  | {
      ok: false;
      response: Response;
    };

export type PublicApiEnforcementOptions = {
  now?: number;
  clientIp?: string;
  env?: Record<string, string | undefined>;
  store?: PublicApiEnforcementStore;
};

const AUTH_BEARER_RE = /^Bearer\s+(.+)$/i;
const DEFAULT_ANONYMOUS_IP = "unknown";
const DEFAULT_MAX_COUNTER_BUCKETS = 5_000;

export async function enforcePublicApiAccess(
  req: Request,
  policy: PublicApiEndpointPolicy,
  opts: PublicApiEnforcementOptions = {},
): Promise<PublicApiEnforcementResult> {
  const env = opts.env ?? readProcessEnv();
  const now = opts.now ?? Date.now();
  const store = opts.store ?? defaultPublicApiEnforcementStore;

  if (policy.killSwitch && env[policy.killSwitch] === "1") {
    return denied("endpoint temporarily disabled", 503);
  }

  const rawKey = readApiKey(req);
  const keyRecord = rawKey ? await store.lookupApiKey(rawKey) : null;

  if (rawKey && !keyRecord) {
    return denied("api key not allowed", 403);
  }

  if (keyRecord && keyRecord.status !== "active") {
    return denied("api key not allowed", 403);
  }

  if (policy.targetAccess === "key_required" && !keyRecord) {
    return denied("api key required", 401);
  }

  const limit = keyRecord ? policy.keyedLimit : policy.anonymousLimit;
  if (!limit) return { ok: true, keyRecord, rateLimit: null };

  const effectiveEnv =
    env.JFK_TRUSTED_PROXY_HOPS !== undefined &&
    env.JFK_TRUSTED_PROXY_HOPS.trim() !== ""
      ? env
      : {
          ...env,
          JFK_TRUSTED_PROXY_HOPS:
            env.JFK_API_TRUST_PROXY_HEADERS === "1" ? "1" : "0",
        };
  const bucket = keyRecord
    ? `key:${keyRecord.keyId}:${policy.path}`
    : `ip:${opts.clientIp ?? (readTrustedClientIp(req, effectiveEnv) || DEFAULT_ANONYMOUS_IP)}:${policy.path}`;
  const rateLimit = await store.incrementCounter(bucket, limit, now);

  if (rateLimit.count > limit.requests) {
    const retryAfter = Math.max(1, Math.ceil((rateLimit.resetAt - now) / 1000));
    return denied("rate limit exceeded", 429, {
      "retry-after": String(retryAfter),
      "x-ratelimit-limit": String(limit.requests),
      "x-ratelimit-remaining": "0",
      "x-ratelimit-reset": new Date(rateLimit.resetAt).toISOString(),
    });
  }

  return { ok: true, keyRecord, rateLimit };
}

/**
 * Looks up the /api/v1 policy for this request and applies it.
 * Returns a denial Response, or null when the request may continue.
 */
export async function denyUnauthorizedPublicApi(
  req: Request,
  opts: PublicApiEnforcementOptions = {},
): Promise<Response | null> {
  const policy = findPublicApiEndpointPolicy("GET", new URL(req.url).pathname);
  if (!policy) return errorResponse("api route policy missing", 500);
  const access = await enforcePublicApiAccess(req, policy, opts);
  return access.ok ? null : access.response;
}

export function readApiKey(req: Request): string | null {
  const authorization = req.headers.get("authorization");
  const bearer = authorization?.match(AUTH_BEARER_RE)?.[1]?.trim();
  if (bearer) return bearer;

  const headerKey = req.headers.get("x-jfkrc-api-key")?.trim();
  return headerKey || null;
}

export class InMemoryPublicApiEnforcementStore
  implements PublicApiEnforcementStore
{
  private readonly keys = new Map<string, PublicApiKeyRecord>();
  private readonly keyedCounters = new Map<string, PublicApiCounterResult>();
  private readonly anonymousCounters = new Map<string, PublicApiCounterResult>();
  private readonly maxBuckets: number;

  constructor(
    keys: Record<string, PublicApiKeyRecord> = {},
    opts: { maxBuckets?: number } = {},
  ) {
    for (const [rawKey, record] of Object.entries(keys)) {
      this.keys.set(rawKey, record);
    }
    this.maxBuckets =
      opts.maxBuckets && opts.maxBuckets > 0
        ? Math.floor(opts.maxBuckets)
        : DEFAULT_MAX_COUNTER_BUCKETS;
  }

  async lookupApiKey(rawKey: string): Promise<PublicApiKeyRecord | null> {
    return findKeyConstantTime(this.keys, rawKey);
  }

  async incrementCounter(
    bucket: string,
    window: PublicApiRateWindow,
    now: number,
  ): Promise<PublicApiCounterResult> {
    const target = bucket.startsWith("key:")
      ? this.keyedCounters
      : this.anonymousCounters;
    return this.incrementMap(target, bucket, window, now);
  }

  private incrementMap(
    map: Map<string, PublicApiCounterResult>,
    bucket: string,
    window: PublicApiRateWindow,
    now: number,
  ): PublicApiCounterResult {
    if (!map.has(bucket) && map.size >= this.maxBuckets) {
      for (const [key, entry] of map) {
        if (entry.resetAt <= now) map.delete(key);
      }
      while (map.size >= this.maxBuckets) {
        const oldest = map.keys().next().value;
        if (oldest === undefined) break;
        map.delete(oldest);
      }
    }

    const current = map.get(bucket);
    const next =
      !current || current.resetAt <= now
        ? {
            count: 1,
            resetAt: now + window.windowSeconds * 1000,
          }
        : { ...current, count: current.count + 1 };

    map.delete(bucket);
    map.set(bucket, next);
    return next;
  }
}

class EnvBackedPublicApiEnforcementStore extends InMemoryPublicApiEnforcementStore {
  async lookupApiKey(rawKey: string): Promise<PublicApiKeyRecord | null> {
    return findKeyConstantTime(readConfiguredKeys(readProcessEnv()), rawKey);
  }
}

export const defaultPublicApiEnforcementStore =
  new EnvBackedPublicApiEnforcementStore();

function denied(
  message: string,
  status: number,
  headers?: Record<string, string>,
): PublicApiEnforcementResult {
  return {
    ok: false,
    response: errorResponse(message, status, headers),
  };
}

function findKeyConstantTime(
  entries: Iterable<[string, PublicApiKeyRecord]>,
  rawKey: string,
): PublicApiKeyRecord | null {
  let matched: PublicApiKeyRecord | null = null;
  for (const [configuredKey, record] of entries) {
    if (timingSafeEqualString(configuredKey, rawKey)) {
      matched = record;
    }
  }
  return matched;
}

function readConfiguredKeys(
  env: Record<string, string | undefined>,
): Array<[string, PublicApiKeyRecord]> {
  const rawKeys = (env.JFK_API_KEYS ?? "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);

  return rawKeys.map((key, index) => [
    key,
    {
      keyId: `env-${index + 1}`,
      status: "active" as const,
      tier: "researcher" as const,
    },
  ]);
}

function readProcessEnv(): Record<string, string | undefined> {
  return typeof process === "undefined" ? {} : process.env;
}
