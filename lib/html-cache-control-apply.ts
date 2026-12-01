/**
 * Server-only: records Cache-Control after an entity/document HTML
 * render outcome is known. Do not import this from middleware or client
 * components — it uses `next/headers`.
 */

import { headers } from "next/headers";
import { JFK_REQUEST_ID_HEADER } from "./cost-request";
import {
  htmlCacheControlForPage,
  rememberHtmlCacheControl,
  type HtmlPageCacheKind,
} from "./html-cache-control";

export async function applyHtmlPageCacheControl(
  kind: HtmlPageCacheKind,
): Promise<string> {
  const cacheControl = htmlCacheControlForPage(kind);
  const requestId = (await headers()).get(JFK_REQUEST_ID_HEADER);
  if (requestId) rememberHtmlCacheControl(requestId, cacheControl);
  return cacheControl;
}
