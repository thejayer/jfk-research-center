/**
 * Server-only: writes Cache-Control after an entity/document HTML
 * render outcome is known. Do not import this from middleware or client
 * components — it uses Node's http.Server request context.
 */

import "server-only";
import {
  htmlCacheControlForPage,
  type HtmlPageCacheKind,
} from "./html-cache-control";
import {
  bindHtmlCacheControlContext,
  setHtmlResponseCacheControl,
  setHtmlResponseStatus,
} from "./html-cache-control-response";

export function applyHtmlPageCacheControl(kind: HtmlPageCacheKind): string {
  bindHtmlCacheControlContext();
  const cacheControl = htmlCacheControlForPage(kind);
  if (!setHtmlResponseCacheControl(cacheControl)) {
    console.error(
      "[html-cache-control] Cache-Control not applied (headers already sent or missing request context)",
      { kind, cacheControl },
    );
  }
  return cacheControl;
}

/**
 * Missing entity/document/topic records: keep HTTP 404 and no-store, but
 * return the archive 404 UI from the page so the heading is in the HTML.
 * Throws nothing; callers should `return <ArchiveNotFound />`.
 */
export function applyHtmlNotFoundResponse(): boolean {
  applyHtmlPageCacheControl("not-found");
  const applied = setHtmlResponseStatus(404);
  if (!applied) {
    console.error(
      "[html-cache-control] HTTP 404 not applied (headers already sent or missing request context)",
    );
  }
  return applied;
}
