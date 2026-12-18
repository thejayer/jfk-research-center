/**
 * Same-origin checks for state-changing `/api/auth/*` POSTs.
 *
 * Browsers send `Sec-Fetch-Site: same-origin` on first-party fetch()
 * and form POSTs. `Origin` is the fallback when the fetch-site header
 * is missing (older clients, some test harnesses). Cross-site requests
 * fail closed.
 *
 * Google OAuth callback is a cross-site GET and must use the OAuth
 * `state` cookie instead of this helper.
 */

function hostnameOf(value: string): string | null {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function requestHostname(req: Request): string {
  const host = req.headers.get("host")?.split(":")[0]?.trim().toLowerCase();
  if (host) return host;
  try {
    return new URL(req.url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function originMatchesRequest(origin: string, req: Request): boolean {
  const originHost = hostnameOf(origin);
  const host = requestHostname(req);
  if (!originHost || !host) return false;
  return originHost === host;
}

/**
 * Returns true when a mutation is a first-party request from this origin.
 *
 * @param req Incoming request (NextRequest or Fetch Request).
 */
export function isTrustedMutationRequest(req: Request): boolean {
  const fetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite === "same-origin") return true;
  if (fetchSite === "cross-site" || fetchSite === "same-site") return false;

  const origin = req.headers.get("origin")?.trim();
  if (origin) return originMatchesRequest(origin, req);

  return false;
}
