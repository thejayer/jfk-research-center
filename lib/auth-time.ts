/**
 * Firebase-recommended freshness window for minting a session cookie and
 * for sensitive account actions (deletion). `auth_time` is seconds since
 * epoch on the ID token / session cookie.
 */
export const AUTH_TIME_MAX_AGE_SEC = 5 * 60;
const CLOCK_SKEW_SEC = 60;

export class StaleAuthTimeError extends Error {
  constructor(message = "auth_time is too old") {
    super(message);
    this.name = "StaleAuthTimeError";
  }
}

export function isAuthTimeFresh(
  authTime: unknown,
  nowSec: number = Math.floor(Date.now() / 1000),
): boolean {
  if (typeof authTime !== "number" || !Number.isFinite(authTime)) return false;
  if (authTime > nowSec + CLOCK_SKEW_SEC) return false;
  return nowSec - authTime <= AUTH_TIME_MAX_AGE_SEC;
}

export function assertFreshAuthTime(
  authTime: unknown,
  nowSec: number = Math.floor(Date.now() / 1000),
): void {
  if (!isAuthTimeFresh(authTime, nowSec)) {
    throw new StaleAuthTimeError();
  }
}
