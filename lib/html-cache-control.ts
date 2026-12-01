/**
 * Cache-Control for anonymous entity and document HTML.
 *
 * Middleware cannot see the eventual status, so it defaults those routes
 * to private, no-store. The page applies the public CDN header only after
 * a complete 200. 404, 5xx, and degraded renders stay no-store.
 *
 * Values for complete HTML:
 *   s-maxage=3600 — origin is revalidated at most hourly. Entity/document
 *     HTML only changes when curated warehouse tables are rebuilt.
 *   stale-while-revalidate=86400 — recrawls can keep hitting CDN for a
 *     day after expiry while one origin refresh runs in the background.
 *
 * Do not apply the public header to /api/*, /admin, cookie/auth
 * responses, 404s, 5xx, or degraded entity pages.
 */

import { headers } from "next/headers";
import { JFK_REQUEST_ID_HEADER } from "./cost-request";

export const PUBLIC_HTML_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=86400";

export const PRIVATE_NO_STORE_CACHE_CONTROL = "private, no-store";

export type HtmlPageCacheKind = "complete" | "not-found" | "error" | "degraded";

export type EntityHtmlCacheInput = {
  fetchStatus: "fulfilled" | "rejected";
  entity: {
    topicCountsUnavailable?: boolean;
    mentionExcerptsFellBack?: boolean;
  } | null;
};

export type DocumentHtmlCacheInput = {
  fetchStatus: "fulfilled" | "rejected";
  document: object | null;
};

const pendingHtmlCacheControl = new Map<string, string>();

/**
 * Shared-cache header for a completed anonymous entity/document page, or
 * null when the path is not HTML that may ever be stored by Cloud CDN.
 */
export function publicHtmlCacheControl(pathname: string): string | null {
  return isEntityOrDocumentHtmlPath(pathname)
    ? PUBLIC_HTML_CACHE_CONTROL
    : null;
}

/**
 * Middleware default for entity/document HTML: never public, because the
 * status and completeness are not known yet.
 */
export function middlewareHtmlCacheControl(pathname: string): string | null {
  return isEntityOrDocumentHtmlPath(pathname)
    ? PRIVATE_NO_STORE_CACHE_CONTROL
    : null;
}

export function isEntityOrDocumentHtmlPath(pathname: string): boolean {
  if (pathname.startsWith("/api/") || pathname === "/api") return false;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return false;
  return (
    pathMatchesPrefix(pathname, "/entity") ||
    pathMatchesPrefix(pathname, "/document")
  );
}

export function htmlCacheControlForPage(kind: HtmlPageCacheKind): string {
  return kind === "complete"
    ? PUBLIC_HTML_CACHE_CONTROL
    : PRIVATE_NO_STORE_CACHE_CONTROL;
}

export function decideEntityHtmlCache(input: EntityHtmlCacheInput): {
  action: "render" | "not-found" | "error";
  kind: HtmlPageCacheKind;
  cacheControl: string;
} {
  if (input.fetchStatus === "rejected") {
    return {
      action: "error",
      kind: "error",
      cacheControl: htmlCacheControlForPage("error"),
    };
  }
  if (!input.entity) {
    return {
      action: "not-found",
      kind: "not-found",
      cacheControl: htmlCacheControlForPage("not-found"),
    };
  }
  const kind =
    input.entity.topicCountsUnavailable ||
    input.entity.mentionExcerptsFellBack
      ? "degraded"
      : "complete";
  return {
    action: "render",
    kind,
    cacheControl: htmlCacheControlForPage(kind),
  };
}

export function decideDocumentHtmlCache(input: DocumentHtmlCacheInput): {
  action: "render" | "not-found" | "error";
  kind: HtmlPageCacheKind;
  cacheControl: string;
} {
  if (input.fetchStatus === "rejected") {
    return {
      action: "error",
      kind: "error",
      cacheControl: htmlCacheControlForPage("error"),
    };
  }
  if (!input.document) {
    return {
      action: "not-found",
      kind: "not-found",
      cacheControl: htmlCacheControlForPage("not-found"),
    };
  }
  return {
    action: "render",
    kind: "complete",
    cacheControl: htmlCacheControlForPage("complete"),
  };
}

export function rememberHtmlCacheControl(
  requestId: string,
  cacheControl: string,
): void {
  if (!requestId) return;
  pendingHtmlCacheControl.set(requestId, cacheControl);
}

export function peekHtmlCacheControl(
  requestId: string | undefined | null,
): string | undefined {
  if (!requestId) return undefined;
  return pendingHtmlCacheControl.get(requestId);
}

export function clearHtmlCacheControl(
  requestId: string | undefined | null,
): void {
  if (!requestId) return;
  pendingHtmlCacheControl.delete(requestId);
}

export function requestIdFromNodeHeaders(
  headers: Record<string, unknown> | undefined,
): string | undefined {
  const raw = headers?.[JFK_REQUEST_ID_HEADER];
  if (typeof raw === "string" && raw) return raw;
  if (Array.isArray(raw) && typeof raw[0] === "string") return raw[0];
  return undefined;
}

/**
 * Records the Cache-Control that instrumentation.ts writes onto the Node
 * response once the HTML outcome is known.
 */
export async function applyHtmlPageCacheControl(
  kind: HtmlPageCacheKind,
): Promise<string> {
  const cacheControl = htmlCacheControlForPage(kind);
  const requestId = (await headers()).get(JFK_REQUEST_ID_HEADER);
  if (requestId) rememberHtmlCacheControl(requestId, cacheControl);
  return cacheControl;
}

function pathMatchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}
