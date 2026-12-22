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

function expectedRequestOrigin(req: Request): string | null {
  let reqUrl: URL;
  try {
    reqUrl = new URL(req.url);
  } catch {
    return null;
  }

  const forwardedProto = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const protocol =
    forwardedProto === "http" || forwardedProto === "https"
      ? `${forwardedProto}:`
      : reqUrl.protocol;
  const host = req.headers.get("host")?.trim().toLowerCase() || reqUrl.host.toLowerCase();
  if (!host) return null;

  try {
    return new URL(`${protocol}//${host}`).origin.toLowerCase();
  } catch {
    return null;
  }
}

function originMatchesRequest(origin: string, req: Request): boolean {
  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }
  if (originUrl.protocol !== "http:" && originUrl.protocol !== "https:") {
    return false;
  }
  if (
    originUrl.pathname !== "/" ||
    originUrl.search !== "" ||
    originUrl.hash !== "" ||
    originUrl.username !== "" ||
    originUrl.password !== ""
  ) {
    return false;
  }
  const expected = expectedRequestOrigin(req);
  if (!expected) return false;
  return originUrl.origin.toLowerCase() === expected;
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
