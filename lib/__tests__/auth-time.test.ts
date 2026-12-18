import { describe, expect, it } from "vitest";
import {
  AUTH_TIME_MAX_AGE_SEC,
  assertFreshAuthTime,
  isAuthTimeFresh,
  StaleAuthTimeError,
} from "../auth-time";

describe("auth_time freshness", () => {
  const now = 1_700_000_000;

  it("accepts tokens issued within 5 minutes", () => {
    expect(AUTH_TIME_MAX_AGE_SEC).toBe(300);
    expect(isAuthTimeFresh(now, now)).toBe(true);
    expect(isAuthTimeFresh(now - 299, now)).toBe(true);
    expect(() => assertFreshAuthTime(now - 60, now)).not.toThrow();
  });

  it("rejects missing, future, and stale auth_time", () => {
    expect(isAuthTimeFresh(undefined, now)).toBe(false);
    expect(isAuthTimeFresh("1700000000", now)).toBe(false);
    expect(isAuthTimeFresh(now - 301, now)).toBe(false);
    expect(isAuthTimeFresh(now + 120, now)).toBe(false);
    expect(() => assertFreshAuthTime(now - 400, now)).toThrow(StaleAuthTimeError);
  });
});
