/**
 * Public-site origin helpers for auth redirects and advertised URLs.
 *
 * researchjfk.ai is the public host. Cloud Run `*.run.app` remains
 * ingress-locked and must not be advertised as the primary API server.
 */

export const CANONICAL_PUBLIC_ORIGIN = "https://researchjfk.ai";

const PUBLIC_HOSTS = new Set(["researchjfk.ai", "www.researchjfk.ai"]);

type Env = Record<string, string | undefined>;

export type PublicOriginInput = {
  requestOrigin?: string | null;
  requestHost?: string | null;
  siteUrl?: string | null;
  env?: Env;
};

/**
 * Returns true when the hostname is a Cloud Run default host.
 *
 * @param hostname Host header or URL hostname.
 */
export function isCloudRunHost(hostname: string | null | undefined): boolean {
  const host = normalizeHost(hostname);
  return host.endsWith(".run.app");
}

/**
 * Returns true when the hostname is the public custom domain.
 *
 * @param hostname Host header or URL hostname.
 */
export function isPublicSiteHost(hostname: string | null | undefined): boolean {
  return PUBLIC_HOSTS.has(normalizeHost(hostname));
}

/**
 * Resolves the origin that public API docs should advertise.
 *
 * Preference order:
 * 1. SITE_URL / NEXT_PUBLIC_SITE_URL / explicit siteUrl, when it is not *.run.app
 * 2. Canonical public origin when the request Host is researchjfk.ai
 * 3. Request origin for local/dev (non-run.app)
 * 4. Canonical public origin when the request is the locked Cloud Run host
 *
 * @param input Request origin/host plus optional configured site URL.
 * @returns Origin with no trailing slash.
 */
export function resolvePublicOrigin(input: PublicOriginInput = {}): string {
  const env = input.env ?? process.env;
  const configured = normalizeOrigin(
    input.siteUrl ?? env.SITE_URL ?? env.NEXT_PUBLIC_SITE_URL,
  );
  if (configured && !isCloudRunHost(hostnameOf(configured))) {
    return configured;
  }

  const requestHost =
    normalizeHost(input.requestHost) || hostnameOf(input.requestOrigin ?? "");
  if (isPublicSiteHost(requestHost)) {
    return CANONICAL_PUBLIC_ORIGIN;
  }

  const requestOrigin = normalizeOrigin(input.requestOrigin);
  if (requestOrigin && !isCloudRunHost(hostnameOf(requestOrigin))) {
    return requestOrigin;
  }

  return CANONICAL_PUBLIC_ORIGIN;
}

/**
 * Builds the advertised `/api/v1` server URL for OpenAPI and docs.
 *
 * @param input Request origin/host plus optional configured site URL.
 * @returns Absolute `/api/v1` base with no trailing slash.
 */
export function publicApiV1BaseUrl(input: PublicOriginInput = {}): string {
  return `${resolvePublicOrigin(input)}/api/v1`;
}

/**
 * Origin for auth redirects (`continueUrl`, Google `redirect_uri`).
 *
 * Uses SITE_URL / NEXT_PUBLIC_SITE_URL when set and not a Cloud Run
 * host. Otherwise the canonical public origin. Never the request Host.
 */
export function authPublicOrigin(
  env: Env = process.env,
  siteUrl?: string | null,
): string {
  const configured = normalizeOrigin(
    siteUrl ?? env.SITE_URL ?? env.NEXT_PUBLIC_SITE_URL,
  );
  if (configured && !isCloudRunHost(hostnameOf(configured))) {
    return configured;
  }
  return CANONICAL_PUBLIC_ORIGIN;
}

function normalizeHost(value: string | null | undefined): string {
  if (!value) return "";
  return value.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.+$/, "");
}

function hostnameOf(origin: string): string {
  try {
    return normalizeHost(new URL(origin).hostname);
  } catch {
    return "";
  }
}

function normalizeOrigin(value: string | null | undefined): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return `${url.protocol}//${url.host}`;
  } catch {
    return "";
  }
}
