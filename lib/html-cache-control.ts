/**
 * Cache-Control for anonymous entity, document, and topic HTML.
 *
 * This module is imported by Edge middleware, so it must stay free of
 * Node builtins (http, fs, and similar) and of next/headers.
 *
 * Middleware cannot see the eventual status, so it defaults those routes
 * to private, no-store. The page overwrites that header only after a
 * complete 200, and only because these routes are non-streaming (no
 * loading.tsx / Suspense above the decision). 404, 5xx, and degraded
 * renders stay no-store.
 *
 * Values for complete HTML:
 *   s-maxage=3600 — origin is revalidated at most hourly. Entity/document/
 *     topic HTML only changes when curated warehouse tables are rebuilt.
 *   stale-while-revalidate=86400 — recrawls can keep hitting CDN for a
 *     day after expiry while one origin refresh runs in the background.
 *
 * Do not apply the public header to /api/*, /admin, /search, cookie/auth
 * responses, 404s, 5xx, or degraded entity pages. Homepage HTML stays
 * no-store while it is force-dynamic.
 */

export const PUBLIC_HTML_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=86400";

export const PRIVATE_NO_STORE_CACHE_CONTROL = "private, no-store";

/** Auth 404s and other non-personalized no-store JSON. */
export const NO_STORE_CACHE_CONTROL = "no-store";

export type HtmlPageCacheKind = "complete" | "not-found" | "error" | "degraded";

export type EntityHtmlCacheInput = {
  fetchStatus: "fulfilled" | "rejected";
  entity: {
    topicCountsUnavailable?: boolean;
    mentionExcerptsFellBack?: boolean;
    detailsUnavailable?: boolean;
  } | null;
};

export type DocumentHtmlCacheInput = {
  fetchStatus: "fulfilled" | "rejected";
  document: {
    id?: string;
    document?: {
      ocrBodyUnavailable?: boolean;
    };
  } | null;
};

export type TopicHtmlCacheInput = {
  fetchStatus: "fulfilled" | "rejected";
  topic: {
    slug?: string;
    editorialDegraded?: boolean;
  } | null;
};

/**
 * Shared-cache header for a completed anonymous entity/document/topic page,
 * or null when the path is not HTML that may ever be stored by Cloud CDN.
 */
export function publicHtmlCacheControl(pathname: string): string | null {
  return isPublicArchivalHtmlPath(pathname)
    ? PUBLIC_HTML_CACHE_CONTROL
    : null;
}

/**
 * Middleware default for archival HTML: never public, because the
 * status and completeness are not known yet.
 */
export function middlewareHtmlCacheControl(pathname: string): string | null {
  return isPublicArchivalHtmlPath(pathname)
    ? PRIVATE_NO_STORE_CACHE_CONTROL
    : null;
}

export function isPublicArchivalHtmlPath(pathname: string): boolean {
  if (pathname.startsWith("/api/") || pathname === "/api") return false;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return false;
  if (pathname === "/search" || pathname.startsWith("/search/")) return false;
  return (
    pathMatchesPrefix(pathname, "/entity") ||
    pathMatchesPrefix(pathname, "/document") ||
    pathMatchesPrefix(pathname, "/topic")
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
    input.entity.mentionExcerptsFellBack ||
    input.entity.detailsUnavailable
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
  const kind = input.document.document?.ocrBodyUnavailable
    ? "degraded"
    : "complete";
  return {
    action: "render",
    kind,
    cacheControl: htmlCacheControlForPage(kind),
  };
}

export function decideTopicHtmlCache(input: TopicHtmlCacheInput): {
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
  if (!input.topic) {
    return {
      action: "not-found",
      kind: "not-found",
      cacheControl: htmlCacheControlForPage("not-found"),
    };
  }
  const kind = input.topic.editorialDegraded ? "degraded" : "complete";
  return {
    action: "render",
    kind,
    cacheControl: htmlCacheControlForPage(kind),
  };
}

function pathMatchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}
