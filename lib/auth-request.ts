import { createHash, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isTrustedMutationRequest } from "./auth-csrf";
import { clientIpOrUnknown } from "./client-ip";
import { noStoreJson } from "./login-gate";
import { authPublicOrigin } from "./public-site-url";
import { timingSafeEqualString } from "./timing-safe";
import { USER_SESSION_COOKIE_BASE } from "./user-session";
import { safeUserNextPath } from "./user-next-path";

export const OAUTH_STATE_COOKIE_NAME = "__Host-jfk_oauth_state";
export const OAUTH_NEXT_COOKIE_NAME = "__Host-jfk_oauth_next";
export const OAUTH_COOKIE_MAX_AGE_SEC = 10 * 60;

export function csrfRejectedResponse(): NextResponse {
  return noStoreJson({ error: "invalid request origin" }, 403);
}

export function requireTrustedMutation(req: Request): NextResponse | null {
  if (isTrustedMutationRequest(req)) return null;
  return csrfRejectedResponse();
}

export function publicRequestOrigin(_req?: NextRequest): string {
  return authPublicOrigin();
}

export function nextFromRequest(
  req: NextRequest,
  bodyNext?: unknown,
): string {
  const fromBody = typeof bodyNext === "string" ? bodyNext : null;
  return safeUserNextPath(
    fromBody ?? req.nextUrl.searchParams.get("next"),
  );
}

export function createOAuthState(): string {
  return randomBytes(32).toString("base64url");
}

export function oauthStateMatches(expected: string, returned: string): boolean {
  if (!expected || !returned) return false;
  return timingSafeEqualString(expected, returned);
}

export function requestClientIp(req: NextRequest): string {
  return clientIpOrUnknown(req);
}

export function applyOAuthCookies(
  res: NextResponse,
  state: string,
  nextPath: string,
): void {
  const options = {
    ...USER_SESSION_COOKIE_BASE,
    maxAge: OAUTH_COOKIE_MAX_AGE_SEC,
  };
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, state, options);
  res.cookies.set(OAUTH_NEXT_COOKIE_NAME, nextPath, options);
}

export function clearOAuthCookies(res: NextResponse): void {
  const options = { ...USER_SESSION_COOKIE_BASE, maxAge: 0 };
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, "", options);
  res.cookies.set(OAUTH_NEXT_COOKIE_NAME, "", options);
}

export function hashedUserId(uid: string): string {
  return createHash("sha256").update(uid).digest("hex").slice(0, 16);
}

const AUTH_ERROR_EVENTS = new Set([
  "auth_email_link_send_failed",
  "auth_email_link_complete_failed",
]);

/**
 * Structured stdout/stderr JSON for Cloud Logging. Error events use
 * `console.error` plus `severity: "ERROR"` so a log-based metric can
 * match the stable `event` name without creating GCP resources here.
 */
export function logAuthEvent(
  event: string,
  extra: Record<string, unknown> = {},
): void {
  const isError = AUTH_ERROR_EVENTS.has(event);
  const payload = JSON.stringify({
    event,
    ...(isError ? { severity: "ERROR" } : {}),
    ...extra,
  });
  if (isError) {
    console.error(payload);
  } else {
    console.info(payload);
  }
}
