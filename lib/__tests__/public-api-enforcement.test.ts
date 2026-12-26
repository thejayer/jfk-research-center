import { describe, expect, it } from "vitest";
import { findPublicApiEndpointPolicy } from "../public-api-access";
import {
  denyUnauthorizedPublicApi,
  enforcePublicApiAccess,
  InMemoryPublicApiEnforcementStore,
  readApiKey,
  type PublicApiEnforcementStore,
} from "../public-api-enforcement";

const NOW = Date.UTC(2026, 0, 1, 12);

const WAREHOUSE_PATHS = [
  "/api/v1/documents",
  "/api/v1/documents/104-10535-10001",
  "/api/v1/entities",
  "/api/v1/entities/oswald",
  "/api/v1/topics",
  "/api/v1/topics/mexico-city",
  "/api/v1/timeline",
  "/api/v1/search/semantic",
] as const;

describe("public API enforcement", () => {
  it("reads API keys from bearer auth and script-friendly headers", () => {
    expect(
      readApiKey(
        new Request("https://example.test/api/v1/search/semantic", {
          headers: { authorization: "Bearer test-key" },
        }),
      ),
    ).toBe("test-key");

    expect(
      readApiKey(
        new Request("https://example.test/api/v1/search/semantic", {
          headers: { "x-jfkrc-api-key": " header-key " },
        }),
      ),
    ).toBe("header-key");
  });

  it("requires a key on every warehouse and Vertex route", async () => {
    for (const path of WAREHOUSE_PATHS) {
      const policy = findPublicApiEndpointPolicy("GET", path);
      expect(policy, path).not.toBeNull();

      const result = await enforcePublicApiAccess(
        new Request(`https://example.test${path}`),
        policy!,
        { now: NOW, store: throwingStore() },
      );

      expect(result.ok, path).toBe(false);
      if (!result.ok) {
        expect(result.response.status, path).toBe(401);
        await expect(result.response.json()).resolves.toEqual({
          error: "api key required",
        });
      }
    }
  });

  it("rejects unknown and inactive API keys", async () => {
    const policy = findPublicApiEndpointPolicy(
      "GET",
      "/api/v1/search/semantic",
    );
    expect(policy).not.toBeNull();

    const store = new InMemoryPublicApiEnforcementStore({
      paused: { keyId: "paused", status: "paused", tier: "researcher" },
    });

    const unknown = await enforcePublicApiAccess(
      keyedRequest("missing"),
      policy!,
      { now: NOW, store },
    );
    const paused = await enforcePublicApiAccess(keyedRequest("paused"), policy!, {
      now: NOW,
      store,
    });

    expect(unknown.ok).toBe(false);
    expect(paused.ok).toBe(false);
    if (!unknown.ok) expect(unknown.response.status).toBe(403);
    if (!paused.ok) expect(paused.response.status).toBe(403);
  });

  it("allows active keys on keyed warehouse and semantic policies", async () => {
    const store = new InMemoryPublicApiEnforcementStore({
      active: { keyId: "active", status: "active", tier: "researcher" },
    });

    for (const path of ["/api/v1/documents", "/api/v1/search/semantic"]) {
      const policy = findPublicApiEndpointPolicy("GET", path);
      expect(policy).not.toBeNull();

      const result = await enforcePublicApiAccess(
        keyedRequest("active", path),
        policy!,
        { now: NOW, store },
      );

      expect(result).toMatchObject({
        ok: true,
        keyRecord: { keyId: "active", status: "active" },
        rateLimit: { count: expect.any(Number) },
      });
    }
  });

  it("short-circuits kill switches before key lookup or counters", async () => {
    const policy = findPublicApiEndpointPolicy(
      "GET",
      "/api/v1/search/semantic",
    );
    expect(policy).not.toBeNull();

    const result = await enforcePublicApiAccess(keyedRequest("active"), policy!, {
      now: NOW,
      env: { JFK_API_DISABLE_SEMANTIC_SEARCH: "1" },
      store: throwingStore(),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(503);
  });

  it("meters keyed warehouse calls and returns Retry-After on overflow", async () => {
    const policy = findPublicApiEndpointPolicy("GET", "/api/v1/documents");
    expect(policy).not.toBeNull();

    const store = new InMemoryPublicApiEnforcementStore({
      active: { keyId: "active", status: "active", tier: "researcher" },
    });
    const limited = {
      ...policy!,
      keyedLimit: { requests: 1, windowSeconds: 60 },
    };
    const first = await enforcePublicApiAccess(
      keyedRequest("active", "/api/v1/documents?q=oswald"),
      limited,
      { now: NOW, store },
    );
    const second = await enforcePublicApiAccess(
      keyedRequest("active", "/api/v1/documents?q=oswald"),
      limited,
      { now: NOW + 10_000, store },
    );

    expect(first).toMatchObject({ ok: true, rateLimit: { count: 1 } });
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.response.status).toBe(429);
      expect(second.response.headers.get("retry-after")).toBe("50");
      expect(second.response.headers.get("x-ratelimit-limit")).toBe("1");
      expect(second.response.headers.get("x-ratelimit-remaining")).toBe("0");
      expect(second.response.headers.get("x-ratelimit-reset")).toBe(
        new Date(NOW + 60_000).toISOString(),
      );
      const exposed = second.response.headers.get("access-control-expose-headers") ?? "";
      expect(exposed).toContain("retry-after");
      expect(exposed).toContain("x-ratelimit-limit");
      expect(exposed).toContain("x-ratelimit-remaining");
      expect(exposed).toContain("x-ratelimit-reset");
    }
  });

  it("lets anonymous callers read the OpenAPI contract", async () => {
    const denied = await denyUnauthorizedPublicApi(
      new Request("https://example.test/api/v1/openapi.json"),
      { now: NOW, store: new InMemoryPublicApiEnforcementStore() },
    );
    expect(denied).toBeNull();
  });

  it("denies unauthenticated warehouse calls through the route helper", async () => {
    const denied = await denyUnauthorizedPublicApi(
      new Request("https://example.test/api/v1/entities"),
      { now: NOW, store: throwingStore() },
    );
    expect(denied?.status).toBe(401);
  });

  it("ignores spoofable proxy IP headers unless explicitly trusted", async () => {
    const policy = findPublicApiEndpointPolicy("GET", "/api/v1/openapi.json");
    expect(policy).not.toBeNull();

    const limitedPolicy = {
      ...policy!,
      anonymousLimit: { requests: 1, windowSeconds: 60 },
    };
    const store = new InMemoryPublicApiEnforcementStore();
    const first = await enforcePublicApiAccess(
      forwardedOpenApiRequest("198.51.100.10"),
      limitedPolicy,
      { now: NOW, store },
    );
    const second = await enforcePublicApiAccess(
      forwardedOpenApiRequest("198.51.100.11"),
      limitedPolicy,
      { now: NOW + 10_000, store },
    );

    expect(first).toMatchObject({ ok: true, rateLimit: { count: 1 } });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.response.status).toBe(429);
  });

  it("uses proxy IP headers only when the deployment opts in", async () => {
    const policy = findPublicApiEndpointPolicy("GET", "/api/v1/openapi.json");
    expect(policy).not.toBeNull();

    const limitedPolicy = {
      ...policy!,
      anonymousLimit: { requests: 1, windowSeconds: 60 },
    };
    const store = new InMemoryPublicApiEnforcementStore();
    const first = await enforcePublicApiAccess(
      forwardedOpenApiRequest("198.51.100.10"),
      limitedPolicy,
      {
        now: NOW,
        env: { JFK_API_TRUST_PROXY_HEADERS: "1" },
        store,
      },
    );
    const second = await enforcePublicApiAccess(
      forwardedOpenApiRequest("198.51.100.11"),
      limitedPolicy,
      {
        now: NOW + 10_000,
        env: { JFK_API_TRUST_PROXY_HEADERS: "1" },
        store,
      },
    );

    expect(first).toMatchObject({ ok: true, rateLimit: { count: 1 } });
    expect(second).toMatchObject({ ok: true, rateLimit: { count: 1 } });
  });

  it("rejects Object.prototype property names as API keys", async () => {
    const previous = process.env.JFK_API_KEYS;
    process.env.JFK_API_KEYS = "real-key";
    try {
      const policy = findPublicApiEndpointPolicy("GET", "/api/v1/entities");
      expect(policy).not.toBeNull();
      for (const key of ["__proto__", "toString", "constructor"]) {
        const result = await enforcePublicApiAccess(
          keyedRequest(key, "/api/v1/entities"),
          policy!,
          { now: NOW },
        );
        expect(result.ok, key).toBe(false);
        if (!result.ok) expect(result.response.status, key).toBe(403);
      }
    } finally {
      if (previous === undefined) delete process.env.JFK_API_KEYS;
      else process.env.JFK_API_KEYS = previous;
    }
  });

  it("uses right-to-left trusted proxy hops to defeat spoofed leftmost XFF entries", async () => {
    const policy = findPublicApiEndpointPolicy("GET", "/api/v1/openapi.json");
    expect(policy).not.toBeNull();
    const limitedPolicy = {
      ...policy!,
      anonymousLimit: { requests: 1, windowSeconds: 60 },
    };

    for (const env of [
      { JFK_TRUSTED_PROXY_HOPS: "1" },
      { JFK_API_TRUST_PROXY_HEADERS: "1" },
    ]) {
      const store = new InMemoryPublicApiEnforcementStore();
      const first = await enforcePublicApiAccess(
        new Request("https://example.test/api/v1/openapi.json", {
          headers: {
            "x-forwarded-for": "198.51.100.99, 198.51.100.10, 203.0.113.1",
          },
        }),
        limitedPolicy,
        { now: NOW, env, store },
      );
      const second = await enforcePublicApiAccess(
        new Request("https://example.test/api/v1/openapi.json", {
          headers: {
            "x-forwarded-for": "198.51.100.88, 198.51.100.10, 203.0.113.1",
          },
        }),
        limitedPolicy,
        { now: NOW + 1_000, env, store },
      );

      expect(first).toMatchObject({ ok: true, rateLimit: { count: 1 } });
      expect(second.ok).toBe(false);
      if (!second.ok) expect(second.response.status).toBe(429);
    }
  });

  it("prunes expired counters and evicts the oldest bucket at maxBuckets", async () => {
    const store = new InMemoryPublicApiEnforcementStore({}, { maxBuckets: 2 });
    const window = { requests: 5, windowSeconds: 60 };

    await store.incrementCounter("a", window, NOW);
    await store.incrementCounter("b", window, NOW + 10_000);
    // Touch "a" so "b" becomes the oldest active entry.
    await store.incrementCounter("a", window, NOW + 11_000);
    // Adding "c" before expiry evicts "b" while preserving "a".
    await store.incrementCounter("c", window, NOW + 12_000);

    const a = await store.incrementCounter("a", window, NOW + 13_000);
    const b = await store.incrementCounter("b", window, NOW + 14_000);
    expect(a.count).toBe(3);
    expect(b.count).toBe(1);

    // After "a" and "c" expire, inserting "d" prunes expired entries without dropping "b".
    const d = await store.incrementCounter("d", window, NOW + 73_000);
    expect(d.count).toBe(1);
    const bAfterPrune = await store.incrementCounter("b", window, NOW + 73_500);
    expect(bAfterPrune.count).toBe(2);
  });

  it("fails closed with 500 when no policy matches a /api/v1 path", async () => {
    const denied = await denyUnauthorizedPublicApi(
      new Request("https://example.test/api/v1/does-not-exist"),
      { now: NOW, store: throwingStore() },
    );
    expect(denied?.status).toBe(500);
    await expect(denied?.json()).resolves.toEqual({
      error: "api route policy missing",
    });
  });

  it("isolates keyed quota buckets from anonymous IP bucket churn", async () => {
    const store = new InMemoryPublicApiEnforcementStore(
      { active: { keyId: "active", status: "active", tier: "researcher" } },
      { maxBuckets: 2 },
    );
    const docsPolicy = {
      ...findPublicApiEndpointPolicy("GET", "/api/v1/documents")!,
      keyedLimit: { requests: 1, windowSeconds: 3600 },
    };
    const openApiPolicy = {
      ...findPublicApiEndpointPolicy("GET", "/api/v1/openapi.json")!,
      anonymousLimit: { requests: 5, windowSeconds: 3600 },
    };

    const first = await enforcePublicApiAccess(
      keyedRequest("active", "/api/v1/documents"),
      docsPolicy,
      { now: NOW, store },
    );
    expect(first).toMatchObject({ ok: true, rateLimit: { count: 1 } });

    for (let i = 1; i <= 3; i += 1) {
      await enforcePublicApiAccess(
        new Request("https://example.test/api/v1/openapi.json", {
          headers: { "x-forwarded-for": `198.51.100.${i}, 203.0.113.1` },
        }),
        openApiPolicy,
        { now: NOW + i * 1_000, env: { JFK_TRUSTED_PROXY_HOPS: "1" }, store },
      );
    }

    const second = await enforcePublicApiAccess(
      keyedRequest("active", "/api/v1/documents"),
      docsPolicy,
      { now: NOW + 10_000, store },
    );
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.response.status).toBe(429);
  });

  it("falls back to unknown for single-entry XFF, CF-Connecting-IP, and explicit JFK_TRUSTED_PROXY_HOPS=0", async () => {
    const openApiPolicy = {
      ...findPublicApiEndpointPolicy("GET", "/api/v1/openapi.json")!,
      anonymousLimit: { requests: 1, windowSeconds: 60 },
    };
    const store = new InMemoryPublicApiEnforcementStore();

    const first = await enforcePublicApiAccess(
      new Request("https://example.test/api/v1/openapi.json", {
        headers: { "x-forwarded-for": "198.51.100.10" },
      }),
      openApiPolicy,
      { now: NOW, env: { JFK_TRUSTED_PROXY_HOPS: "1" }, store },
    );
    const cfOnly = await enforcePublicApiAccess(
      new Request("https://example.test/api/v1/openapi.json", {
        headers: { "cf-connecting-ip": "198.51.100.11" },
      }),
      openApiPolicy,
      { now: NOW + 1_000, env: { JFK_TRUSTED_PROXY_HOPS: "1" }, store },
    );
    const explicitZero = await enforcePublicApiAccess(
      new Request("https://example.test/api/v1/openapi.json", {
        headers: { "x-forwarded-for": "198.51.100.12, 203.0.113.1" },
      }),
      openApiPolicy,
      {
        now: NOW + 2_000,
        env: { JFK_TRUSTED_PROXY_HOPS: "0", JFK_API_TRUST_PROXY_HEADERS: "1" },
        store,
      },
    );

    expect(first).toMatchObject({ ok: true, rateLimit: { count: 1 } });
    // Both share the `ip:unknown` bucket because neither resolves a trusted client IP.
    expect(cfOnly.ok).toBe(false);
    if (!cfOnly.ok) expect(cfOnly.response.status).toBe(429);
    expect(explicitZero.ok).toBe(false);
    if (!explicitZero.ok) expect(explicitZero.response.status).toBe(429);
  });
});

function keyedRequest(key: string, path = "/api/v1/search/semantic?q=oswald"): Request {
  return new Request(`https://example.test${path}`, {
    headers: { authorization: `Bearer ${key}` },
  });
}

function forwardedOpenApiRequest(ip: string): Request {
  return new Request("https://example.test/api/v1/openapi.json", {
    headers: { "x-forwarded-for": `${ip}, 203.0.113.1` },
  });
}

function throwingStore(): PublicApiEnforcementStore {
  return {
    async lookupApiKey() {
      throw new Error("lookup should not run");
    },
    async incrementCounter() {
      throw new Error("counter should not run");
    },
  };
}
