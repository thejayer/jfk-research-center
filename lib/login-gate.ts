import { notFound } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import type { DocumentResponse } from "./api-types";
import { isLoginGateEnabled } from "./login-flag";
import { NO_STORE_CACHE_CONTROL } from "./html-cache-control";
import { authPublicOrigin } from "./public-site-url";
import { safeUserNextPath } from "./user-next-path";

export const LOGIN_DISABLED_BODY = {
  error: "login is not enabled",
  feature: "login",
  status: "disabled",
} as const;

export const AUTH_HTTP_METHODS = [
  "GET",
  "HEAD",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
] as const;

export type AuthHttpMethod = (typeof AUTH_HTTP_METHODS)[number];

export type AuthRouteHandler = (req: NextRequest) => Promise<Response>;

export type GatedAuthHandlers = Record<AuthHttpMethod, AuthRouteHandler>;

export function loginGateDisabledResponse(): NextResponse {
  return NextResponse.json(LOGIN_DISABLED_BODY, {
    status: 404,
    headers: { "cache-control": NO_STORE_CACHE_CONTROL },
  });
}

export function loginGateOffResponse(): NextResponse | null {
  if (isLoginGateEnabled()) return null;
  return loginGateDisabledResponse();
}

export function loginGateMethodNotAllowed(allow: string[]): NextResponse {
  return NextResponse.json(
    { error: "method not allowed" },
    {
      status: 405,
      headers: {
        "cache-control": NO_STORE_CACHE_CONTROL,
        allow: allow.join(", "),
      },
    },
  );
}

/**
 * Exports GET/HEAD/POST/PUT/PATCH/DELETE/OPTIONS through one gate.
 *
 * Flag off: every method returns 404 JSON `no-store`. Flag on: supported
 * methods run; HEAD reuses GET when GET is implemented; everything else
 * is 405 `no-store`.
 */
export function gatedAuthRoute(supported: {
  GET?: AuthRouteHandler;
  POST?: AuthRouteHandler;
}): GatedAuthHandlers {
  const allow: string[] = [];
  if (supported.GET) allow.push("GET", "HEAD");
  if (supported.POST) allow.push("POST");

  const wrap = (impl?: AuthRouteHandler): AuthRouteHandler => {
    return async (req) => {
      const off = loginGateOffResponse();
      if (off) return off;
      if (impl) return impl(req);
      return loginGateMethodNotAllowed(allow);
    };
  };

  return {
    GET: wrap(supported.GET),
    HEAD: wrap(supported.GET),
    POST: wrap(supported.POST),
    PUT: wrap(),
    PATCH: wrap(),
    DELETE: wrap(),
    OPTIONS: wrap(),
  };
}

/**
 * App Route Handlers cannot `NextResponse.rewrite()` to a page (Next
 * throws). GET/HEAD on the public URL therefore 307 to the UI page,
 * keeping query params. Flag-off still 404s every method on the public
 * URL before this runs.
 */
export function redirectToAuthUi(
  req: NextRequest,
  uiPath: string,
): NextResponse {
  let url: URL;
  try {
    url = new URL(uiPath, `${authPublicOrigin()}/`);
  } catch {
    url = new URL("/login/ui", `${authPublicOrigin()}/`);
  }
  url.search = req.nextUrl.search;
  if (/[\r\n\0]/.test(url.toString())) {
    url = new URL("/login/ui", `${authPublicOrigin()}/`);
  }
  return NextResponse.redirect(url, {
    status: 307,
    headers: { "cache-control": NO_STORE_CACHE_CONTROL },
  });
}

export function gatedAuthPage(uiPath: string): GatedAuthHandlers {
  return gatedAuthRoute({
    GET: async (req) => redirectToAuthUi(req, uiPath),
  });
}

export function requireLoginGatePage(): void {
  if (!isLoginGateEnabled()) notFound();
}

export function noStoreJson(
  body: unknown,
  status: number,
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": NO_STORE_CACHE_CONTROL },
  });
}

export const LOGIN_UNAUTHORIZED_BODY = {
  error: "authentication required",
  feature: "login",
  status: "unauthenticated",
} as const;

/** Session-varying 200s. Redirects and 401s use `no-store` alone. */
export const LOGIN_PRIVATE_CACHE_CONTROL = "private, no-store";
export const LOGIN_VARY_COOKIE = "Cookie";

/** Bounded excerpt shown on the public document preview. */
export const DOCUMENT_PREVIEW_EXCERPT_MAX_CHARS = 400;

export type LoginGateKind =
  | "public"
  | "auth"
  | "admin"
  | "v1"
  | "html-gated"
  | "api-gated"
  | "document-html"
  | "document-api"
  | "document-emails";

function pathMatchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function stripTrailingSlash(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "") || "/";
  }
  return pathname;
}

const AUTH_UI_ROOTS = [
  "/login/ui",
  "/signup/ui",
  "/login/complete/ui",
  "/account/ui",
  "/privacy/ui",
  "/terms/ui",
] as const;

/**
 * The six auth `/ui` pages, plus nested paths and trailing-slash forms.
 * Flag-off middleware 404s non-GET methods here (including OPTIONS) so
 * Next's default 400 cannot reveal that the route exists.
 */
export function isAuthUiPath(pathname: string): boolean {
  const normalized = stripTrailingSlash(pathname);
  return AUTH_UI_ROOTS.some(
    (root) => normalized === root || normalized.startsWith(`${root}/`),
  );
}

/**
 * Auth pages and `/api/auth/*` are never login-gated (no redirect loops).
 */
export function isAuthExemptPath(pathname: string): boolean {
  const normalized = stripTrailingSlash(pathname);
  return (
    pathMatchesPrefix(normalized, "/login") ||
    pathMatchesPrefix(normalized, "/signup") ||
    pathMatchesPrefix(normalized, "/api/auth")
  );
}

export function isKeyedPublicApiPath(pathname: string): boolean {
  const normalized = stripTrailingSlash(pathname);
  return pathMatchesPrefix(normalized, "/api/v1");
}

export function isDocumentEmailsApiPath(pathname: string): boolean {
  const normalized = stripTrailingSlash(pathname);
  return /^\/api\/document\/[^/]+\/emails(?:\/|$)/.test(normalized);
}

export function classifyLoginGatePath(pathname: string): LoginGateKind {
  const normalized = stripTrailingSlash(pathname);
  if (
    pathMatchesPrefix(normalized, "/admin") ||
    pathMatchesPrefix(normalized, "/api/admin")
  ) {
    return "admin";
  }
  if (isAuthExemptPath(normalized)) return "auth";
  if (isKeyedPublicApiPath(normalized)) return "v1";
  if (isDocumentEmailsApiPath(normalized)) return "document-emails";
  if (pathMatchesPrefix(normalized, "/api/document")) return "document-api";
  if (pathMatchesPrefix(normalized, "/document")) return "document-html";
  if (
    pathMatchesPrefix(normalized, "/api/search") ||
    pathMatchesPrefix(normalized, "/api/compare") ||
    pathMatchesPrefix(normalized, "/api/graph")
  ) {
    return "api-gated";
  }
  if (
    pathMatchesPrefix(normalized, "/search") ||
    pathMatchesPrefix(normalized, "/compare") ||
    pathMatchesPrefix(normalized, "/graph")
  ) {
    return "html-gated";
  }
  return "public";
}

/**
 * Middleware only verifies the session cookie where it must 302/401
 * itself (search/compare/graph). Document HTML/JSON and emails skip
 * that round trip; those handlers call `readUserSession` (React
 * `cache()`) and fail closed.
 */
export function loginPathNeedsUserSession(kind: LoginGateKind): boolean {
  return kind === "html-gated" || kind === "api-gated";
}

/**
 * GET/HEAD on `/ui` fall through so `requireLoginGatePage()` can render
 * the dynamic-page HTML 404 (not the unknown-path `app/not-found.tsx`).
 */
export function isAuthUiPassthroughMethod(method: string | undefined): boolean {
  const normalized = (method ?? "GET").toUpperCase();
  return normalized === "GET" || normalized === "HEAD";
}

function pathnameOfSafeNext(path: string): string {
  const cut = path.search(/[?#]/);
  return cut === -1 ? path : path.slice(0, cut);
}

/**
 * Same-origin `next` for `/login?next=`. Caps at 512, rejects auth pages
 * (no loops), and drops CR/LF so Location cannot be split.
 */
export function loginNextFromRequest(req: NextRequest): string {
  const candidate = `${req.nextUrl.pathname}${req.nextUrl.search}`;
  const safe = safeUserNextPath(candidate);
  if (/[\r\n\0]/.test(safe)) return "/";
  if (isAuthExemptPath(pathnameOfSafeNext(safe))) return "/";
  return safe;
}

function relativeLoginPath(nextPath: string): string {
  const path = `/login?next=${encodeURIComponent(nextPath)}`;
  return /[\r\n\0]/.test(path) ? "/login?next=%2F" : path;
}

/**
 * HTML 302 to `/login?next=` with `no-store`.
 *
 * Next.js Node middleware throws `TypeError: Invalid URL` on a relative
 * Location, so this is an absolute URL pinned to `authPublicOrigin()`
 * (`SITE_URL` or `https://researchjfk.ai`). Never `Host` or
 * `X-Forwarded-Proto`.
 */
export function loginRedirectResponse(req: NextRequest): NextResponse {
  const path = relativeLoginPath(loginNextFromRequest(req));
  let url: URL;
  try {
    url = new URL(path, `${authPublicOrigin()}/`);
  } catch {
    url = new URL("/login?next=%2F", `${authPublicOrigin()}/`);
  }
  if (/[\r\n\0]/.test(url.toString())) {
    url = new URL("/login?next=%2F", `${authPublicOrigin()}/`);
  }
  const res = NextResponse.redirect(url, 302);
  res.headers.set("cache-control", NO_STORE_CACHE_CONTROL);
  appendVaryCookie(res.headers);
  return res;
}

/** JSON 401 with `no-store` for gated first-party APIs. */
export function loginUnauthorizedResponse(): NextResponse {
  return NextResponse.json(LOGIN_UNAUTHORIZED_BODY, {
    status: 401,
    headers: {
      "cache-control": NO_STORE_CACHE_CONTROL,
      vary: LOGIN_VARY_COOKIE,
    },
  });
}

export function appendVaryCookie(headers: Headers): void {
  const current = headers.get("vary");
  if (!current) {
    headers.set("vary", LOGIN_VARY_COOKIE);
    return;
  }
  const parts = current.split(",").map((part) => part.trim().toLowerCase());
  if (parts.includes("cookie")) return;
  headers.set("vary", `${current}, ${LOGIN_VARY_COOKIE}`);
}

export function applyLoginPrivateCacheHeaders(headers: Headers): void {
  headers.set("cache-control", LOGIN_PRIVATE_CACHE_CONTROL);
  appendVaryCookie(headers);
}

function boundPreviewExcerpt(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const chars = Array.from(trimmed);
  if (chars.length <= DOCUMENT_PREVIEW_EXCERPT_MAX_CHARS) return trimmed;
  return `${chars.slice(0, DOCUMENT_PREVIEW_EXCERPT_MAX_CHARS).join("").trimEnd()}…`;
}

/**
 * Public document preview: metadata plus one bounded first-page excerpt.
 * Full OCR pages, mention passages, thumbnails, and chunk cursors are
 * stripped so `?chunk=` cannot walk the record.
 */
export function toDocumentPreview(data: DocumentResponse): DocumentResponse {
  return {
    ...data,
    mentions: [],
    document: {
      ...data.document,
      ocrExcerpt: boundPreviewExcerpt(data.document.ocrExcerpt),
      ocrPages: undefined,
      thumbnailUrl: null,
      ocrFirstChunkOrder: null,
      ocrLastChunkOrder: null,
      ocrPrevChunkOrder: null,
      ocrNextChunkOrder: null,
      ocrLastPageLabel: null,
    },
  };
}

/**
 * Preview fetches the default first page only. Passing `?chunk=` would
 * load that page into `ocrExcerpt` and leak gated OCR 400 chars at a time.
 */
export function documentChunkForPreview(
  access: "off" | "preview" | "full",
  chunkOrder: number | null,
): number | null {
  return access === "preview" ? null : chunkOrder;
}
