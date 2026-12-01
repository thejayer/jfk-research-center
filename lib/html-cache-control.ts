/**
 * Public Cache-Control for anonymous entity and document HTML.
 *
 * force-dynamic App Router pages send Cache-Control: no-cache / no-store,
 * which makes Cloud CDN re-origin every recrawl. These routes are not
 * personalized and are not behind auth, so a shared CDN entry is safe.
 *
 * Values:
 *   s-maxage=3600 — origin is revalidated at most hourly. Entity/document
 *     HTML only changes when curated warehouse tables are rebuilt.
 *   stale-while-revalidate=86400 — recrawls can keep hitting CDN for a
 *     day after expiry while one origin refresh runs in the background.
 *
 * Do not apply this header to /api/*, /admin, or other cookie/auth
 * responses. JSON routes set their own cache-control.
 */

export const PUBLIC_HTML_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=86400";

/**
 * Shared-cache header for anonymous entity/document HTML, or null when
 * the path must not be stored by Cloud CDN.
 */
export function publicHtmlCacheControl(pathname: string): string | null {
  if (pathname.startsWith("/api/") || pathname === "/api") return null;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  if (pathMatchesPrefix(pathname, "/entity")) return PUBLIC_HTML_CACHE_CONTROL;
  if (pathMatchesPrefix(pathname, "/document")) return PUBLIC_HTML_CACHE_CONTROL;
  return null;
}

function pathMatchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}
