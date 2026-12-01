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
