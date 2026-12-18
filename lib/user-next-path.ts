const FALLBACK_USER_PATH = "/";
const SAME_ORIGIN = "https://researchjfk.ai";
export const MAX_USER_NEXT_PATH_LENGTH = 512;

/**
 * Returns a same-origin relative path for post-login navigation.
 *
 * User-controlled `next` query values must not be passed to redirects
 * unless they stay on this origin. Absolute URLs, protocol-relative
 * hosts, and other invalid values fall back to `/`.
 *
 * Mirrors `safeAdminNextPath` with a public-site fallback.
 *
 * @param value Raw `next` query parameter.
 * @returns A site-relative path beginning with `/`.
 */
export function safeUserNextPath(value: string | null | undefined): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (
    !raw ||
    raw.length > MAX_USER_NEXT_PATH_LENGTH ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.includes("\\")
  ) {
    return FALLBACK_USER_PATH;
  }

  try {
    const url = new URL(raw, SAME_ORIGIN);
    if (url.origin !== SAME_ORIGIN) return FALLBACK_USER_PATH;
    const path = `${url.pathname}${url.search}${url.hash}`;
    if (!path.startsWith("/") || path.startsWith("//")) {
      return FALLBACK_USER_PATH;
    }
    return path;
  } catch {
    return FALLBACK_USER_PATH;
  }
}
