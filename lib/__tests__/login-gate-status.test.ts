import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LOGIN_GATE_STATUS_CACHE_KEY,
  LOGIN_GATE_STATUS_CACHE_TTL_MS,
  LOGIN_GATE_STATUS_PATH,
  invalidateLoginGateStatusCache,
  loginGateStatusCacheDecision,
  loginGateStatusIsOn,
  readLoginGateStatusCache,
  writeLoginGateStatusCache,
} from "../login-gate-status";

const store = new Map<string, string>();

describe("login gate status probe", () => {
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("treats only HTTP 200 as the gate being on", () => {
    expect(LOGIN_GATE_STATUS_PATH).toBe("/api/auth/status");
    expect(loginGateStatusIsOn({ ok: true, status: 200 })).toBe(true);
    expect(loginGateStatusIsOn({ ok: false, status: 404 })).toBe(false);
    expect(loginGateStatusIsOn({ ok: false, status: 401 })).toBe(false);
    expect(loginGateStatusIsOn({ ok: true, status: 204 })).toBe(false);
  });

  it("caches only HTTP 200 (on) and 404 (off), never 429 or 5xx as off", () => {
    expect(loginGateStatusCacheDecision({ status: 200 })).toBe(true);
    expect(loginGateStatusCacheDecision({ status: 404 })).toBe(false);
    expect(loginGateStatusCacheDecision({ status: 429 })).toBeNull();
    expect(loginGateStatusCacheDecision({ status: 500 })).toBeNull();
    expect(loginGateStatusCacheDecision({ status: 502 })).toBeNull();
    expect(loginGateStatusCacheDecision({ status: 503 })).toBeNull();
    expect(loginGateStatusCacheDecision({ status: 401 })).toBeNull();
    expect(LOGIN_GATE_STATUS_CACHE_KEY).toBe("jfk.loginGateStatus.v2");
    const runtime = readFileSync(
      path.join(process.cwd(), "components/layout/login-gate-runtime.tsx"),
      "utf8",
    );
    expect(runtime).toContain("loginGateStatusCacheDecision");
    expect(runtime).toMatch(/if \(decision === null\) return/);
  });

  it("caches the probe result in sessionStorage for 10 minutes", () => {
    expect(LOGIN_GATE_STATUS_CACHE_TTL_MS).toBe(10 * 60 * 1000);
    const now = 1_700_000_000_000;
    expect(readLoginGateStatusCache(now)).toBeNull();
    writeLoginGateStatusCache(true, now);
    expect(store.get(LOGIN_GATE_STATUS_CACHE_KEY)).toContain('"enabled":true');
    expect(readLoginGateStatusCache(now + 60_000)).toBe(true);
    expect(readLoginGateStatusCache(now + LOGIN_GATE_STATUS_CACHE_TTL_MS + 1)).toBeNull();
    writeLoginGateStatusCache(false, now);
    expect(readLoginGateStatusCache(now)).toBe(false);
    invalidateLoginGateStatusCache();
    expect(readLoginGateStatusCache(now)).toBeNull();
  });
});
