/**
 * End-user session cookies minted from Firebase Auth ID tokens.
 *
 * Server-only. Lazy-inits the Admin SDK with Application Default
 * Credentials and a project id from env. Never requires a
 * service-account JSON key. Never throws at import time.
 *
 * Cookie: `__Host-jfk_session` — HttpOnly, Secure, SameSite=Lax,
 * Path=/, 14-day lifetime. Verification checks revocation and fails
 * closed.
 */
import "server-only";

import {
  applicationDefault,
  getApps,
  initializeApp,
  type App,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import type { NextResponse } from "next/server";
import { cache } from "react";
import { AuthConfigError, readFirebaseProjectId } from "./auth-config";
import { assertFreshAuthTime } from "./auth-time";

export const USER_SESSION_COOKIE_NAME = "__Host-jfk_session";
export const USER_SESSION_MAX_AGE_SEC = 14 * 24 * 60 * 60;
export const USER_SESSION_EXPIRES_IN_MS = USER_SESSION_MAX_AGE_SEC * 1000;

export type UserSessionProfile = {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  authTime: number | null;
};

export const USER_SESSION_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};

let cachedAuth: Auth | null = null;

function adminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  const projectId = readFirebaseProjectId();
  if (!projectId) {
    throw new AuthConfigError("Firebase project id is not configured");
  }

  return initializeApp({
    credential: applicationDefault(),
    projectId,
  });
}

/**
 * Returns the Firebase Auth Admin client, initializing once per process.
 *
 * @throws AuthConfigError when the project id is missing. ADC failures
 *   surface from the Admin SDK at call time, not at import.
 */
export function getFirebaseAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  cachedAuth = getAuth(adminApp());
  return cachedAuth;
}

/** Test-only: drop the process-local Admin Auth handle. */
export function resetFirebaseAuthForTests(): void {
  cachedAuth = null;
}

export function sessionCookieSetOptions(maxAge = USER_SESSION_MAX_AGE_SEC) {
  return {
    ...USER_SESSION_COOKIE_BASE,
    maxAge,
  };
}

export function applySessionCookie(
  res: NextResponse,
  cookie: { name: string; value: string; maxAge: number },
): NextResponse {
  res.cookies.set(cookie.name, cookie.value, sessionCookieSetOptions(cookie.maxAge));
  return res;
}

export function clearedUserSessionCookie(): {
  name: string;
  value: string;
  maxAge: number;
} {
  return { name: USER_SESSION_COOKIE_NAME, value: "", maxAge: 0 };
}

/**
 * Verifies a Firebase ID token and mints a 14-day session cookie.
 *
 * Requires a verified email. Revocation is checked on mint and again
 * when the session cookie is read.
 */
export async function mintSessionCookie(idToken: string): Promise<{
  name: string;
  value: string;
  maxAge: number;
  uid: string;
}> {
  const token = idToken.trim();
  if (!token) {
    throw new AuthConfigError("missing id token");
  }
  const auth = getFirebaseAuth();
  const decoded = await auth.verifyIdToken(token, true);
  if (!decoded.email_verified) {
    throw new Error("email is not verified");
  }
  assertFreshAuthTime(decoded.auth_time);
  const value = await auth.createSessionCookie(token, {
    expiresIn: USER_SESSION_EXPIRES_IN_MS,
  });
  return {
    name: USER_SESSION_COOKIE_NAME,
    value,
    maxAge: USER_SESSION_MAX_AGE_SEC,
    uid: decoded.uid,
  };
}

function isFirebaseUserNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { code?: unknown; errorInfo?: { code?: unknown } };
  const codes = [record.code, record.errorInfo?.code]
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.toLowerCase());
  return codes.some(
    (code) =>
      code === "auth/user-not-found" || code.endsWith("/user-not-found"),
  );
}

async function readUserSessionUncached(
  cookieValue: string | undefined,
): Promise<UserSessionProfile | null> {
  if (!cookieValue) return null;
  try {
    const decoded = await getFirebaseAuth().verifySessionCookie(
      cookieValue,
      true,
    );
    return {
      uid: decoded.uid,
      email: typeof decoded.email === "string" ? decoded.email : null,
      emailVerified: decoded.email_verified === true,
      authTime:
        typeof decoded.auth_time === "number" ? decoded.auth_time : null,
    };
  } catch {
    return null;
  }
}

/**
 * Verifies a session cookie with Firebase's revocation check.
 *
 * Wrapped in React `cache()` so generateMetadata, the page, and any
 * other App Router callers in the same request share one `getUser`
 * round trip. Middleware is a separate bundle and does not share this
 * cache — it skips document/API paths instead.
 *
 * Any missing cookie, signature failure, expiry, revocation, or SDK
 * error is treated as logged out.
 */
export const readUserSession = cache(readUserSessionUncached);

/**
 * Best-effort refresh-token revocation. Failures are swallowed so
 * logout still clears the cookie.
 */
export async function revokeUserRefreshTokens(uid: string): Promise<void> {
  try {
    await getFirebaseAuth().revokeRefreshTokens(uid);
  } catch {
    // Fail closed on the cookie; revocation is optional.
  }
}

/**
 * Deletes the Firebase Auth user. Callers must have already checked a
 * fresh session (auth_time) and CSRF. `auth/user-not-found` is success
 * so a concurrent delete is idempotent.
 */
export async function deleteFirebaseUser(uid: string): Promise<void> {
  try {
    await getFirebaseAuth().deleteUser(uid);
  } catch (error) {
    if (isFirebaseUserNotFoundError(error)) return;
    throw error;
  }
}
