/**
 * Document preview vs full content, based on the session cookie.
 *
 * Middleware still redirects, 401s, and sets cache headers, but it does
 * not grant full content. The document page and first-party document
 * routes verify the cookie themselves with the PR-1 helper and fail
 * closed. Incoming `x-jfk-login-access*` headers are stripped and
 * never trusted — Next bundles middleware separately from route chunks,
 * so a process-local stamp cannot be shared.
 *
 * Flag off: readers return `"off"` so existing payloads and cache
 * headers stay unchanged.
 */
import { isLoginGateEnabled } from "./login-flag";
import { readUserSession, USER_SESSION_COOKIE_NAME } from "./user-session";

export const LOGIN_ACCESS_HEADER = "x-jfk-login-access";
export const LOGIN_ACCESS_TOKEN_HEADER = "x-jfk-login-access-token";

export type LoginDocumentAccess = "off" | "preview" | "full";

/**
 * Drop client-supplied login-access headers before forwarding. Header
 * names are case-insensitive on `Headers`.
 */
export function stripLoginAccessRequestHeaders(headers: Headers): Headers {
  headers.delete(LOGIN_ACCESS_HEADER);
  headers.delete(LOGIN_ACCESS_TOKEN_HEADER);
  return headers;
}

export function sessionCookieFromHeader(
  cookieHeader: string | null,
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq) !== USER_SESSION_COOKIE_NAME) continue;
    const raw = trimmed.slice(eq + 1);
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return undefined;
}

/**
 * Verifies the session cookie. Missing/invalid cookies are preview when
 * the flag is on. Flag off always returns `"off"`. Forged access headers
 * are ignored.
 */
export async function readLoginDocumentAccess(
  headers: Headers,
): Promise<LoginDocumentAccess> {
  if (!isLoginGateEnabled()) return "off";
  try {
    const session = await readUserSession(sessionCookieFromHeader(headers.get("cookie")));
    return session ? "full" : "preview";
  } catch {
    return "preview";
  }
}
