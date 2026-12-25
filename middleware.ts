import { NextResponse, type NextRequest } from "next/server";
import { CORS_HEADERS } from "@/lib/api-v1";
import { SESSION_COOKIE_NAME, verifySessionValue } from "@/lib/admin-auth";
import { clientIpOrUnknown, readTrustedClientIp } from "@/lib/client-ip";
import {
  classifyCostTrafficUserAgent,
  isAllowedSearchBotUserAgent,
  isCostSensitivePath,
  isDocumentDisallowedBotUserAgent,
  isDocumentWarehousePath,
  isPubliclyCacheableCostApi,
  readAutomatedTrafficBlockReason,
  readCostRateLimitRule,
} from "@/lib/cost-controls";
import { verifyDeclaredSearchBot } from "@/lib/search-bot-verify";
import {
  buildCostRequestFingerprint,
  createRequestId,
  JFK_INTERNAL_REQUEST_MARKER_HEADER,
  JFK_REQUEST_FINGERPRINT_HEADER,
  JFK_REQUEST_ID_HEADER,
  JFK_TRAFFIC_CLASS_HEADER,
  normalizeRequestFingerprint,
  normalizeRequestId,
  validateInternalRequestMarker,
} from "@/lib/cost-request";
import { middlewareHtmlCacheControl } from "@/lib/html-cache-control";
import { stripLoginAccessRequestHeaders } from "@/lib/login-access";
import { isLoginGateEnabled } from "@/lib/login-flag";
import {
  applyLoginPrivateCacheHeaders,
  classifyLoginGatePath,
  isAuthUiPassthroughMethod,
  isAuthUiPath,
  loginGateDisabledResponse,
  loginPathNeedsUserSession,
  loginRedirectResponse,
  loginUnauthorizedResponse,
} from "@/lib/login-gate";
import {
  readUserSession,
  USER_SESSION_COOKIE_NAME,
} from "@/lib/user-session";

type CostRateLimitBucket = {
  count: number;
  resetAt: number;
};

type CostRequestSignals = {
  requestId: string;
  requestFingerprint: string;
  trafficClass: ReturnType<typeof classifyCostTrafficUserAgent>;
};

const COST_TRAFFIC_CLASSES = new Set<CostRequestSignals["trafficClass"]>([
  "known_crawler",
  "legacy_mobile_automation",
  "server_fetch",
  "browser",
  "unknown",
]);

const MAX_COST_RATE_LIMIT_BUCKETS = 5000;
const costRateLimitBuckets = new Map<string, CostRateLimitBucket>();

function isPublicApiV1Path(pathname: string): boolean {
  return pathname === "/api/v1" || pathname.startsWith("/api/v1/");
}

function hasPublicApiKeyHeader(req: NextRequest): boolean {
  const rawApiKey = req.headers?.get("x-jfkrc-api-key")?.trim();
  if (rawApiKey) return true;
  const auth = req.headers?.get("authorization")?.trim() ?? "";
  return /^bearer\s+\S+/i.test(auth);
}

// Gate /admin/* on a valid session cookie. /admin/login is excluded so the
// user can reach it unauthenticated; /api/admin/login is similarly excluded.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const publicApiV1 = isPublicApiV1Path(pathname);

  if (publicApiV1 && req.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: { ...CORS_HEADERS },
    });
  }

  const costSensitive = isCostSensitivePath(pathname);
  const userAgent = req.headers?.get("user-agent") ?? null;
  const searchBotVerified = costSensitive
    ? await verifyDocumentSearchBot(userAgent, req)
    : undefined;
  const costSignals = costSensitive
    ? await buildCostRequestSignals(req, { searchBotVerified })
    : null;

  // Emergency cost-control gate: named crawlers, spoofed search-bot UAs,
  // and the high-confidence rotating legacy-mobile campaign get a 403
  // before route rendering. Keyed /api/v1 requests bypass the UA block so
  // authorized AI agents reach API-key auth and per-key limits.
  const skipUaBlock = publicApiV1 && hasPublicApiKeyHeader(req);
  const blockReason =
    costSensitive && !skipUaBlock
      ? readAutomatedTrafficBlockReason(userAgent, undefined, pathname, {
          searchBotVerified,
        })
      : null;
  if (blockReason) {
    logCostControlEvent("cost_control_block", req, costSignals, blockReason);
    const headers: Record<string, string> = {
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
      "x-jfk-cost-control": blockReason,
      ...(costSignals
        ? { [JFK_REQUEST_ID_HEADER]: costSignals.requestId }
        : {}),
    };
    if (publicApiV1) {
      return NextResponse.json(
        { error: "automated access disabled for cost control" },
        { status: 403, headers: { ...CORS_HEADERS, ...headers } },
      );
    }
    return new NextResponse("automated access disabled for cost control", {
      status: 403,
      headers,
    });
  }

  const rateLimitResponse = rateLimitCostSensitiveRequest(
    req,
    pathname,
    publicApiV1,
  );
  if (rateLimitResponse) {
    logCostControlEvent("cost_control_rate_limit", req, costSignals);
    if (costSignals) {
      rateLimitResponse.headers.set(
        JFK_REQUEST_ID_HEADER,
        costSignals.requestId,
      );
    }
    return rateLimitResponse;
  }

  // Login gate: after crawler 403s and cost 429s so blocked clients
  // still get 403/429, never a login redirect. Flag off is a no-op
  // except OPTIONS/every-method 404s on the undocumented `/ui` pages.
  const loginGateEnabled = isLoginGateEnabled();
  if (!loginGateEnabled) {
    if (isAuthUiPath(pathname) && !isAuthUiPassthroughMethod(req.method)) {
      return loginGateDisabledResponse();
    }
  } else {
    const loginKind = classifyLoginGatePath(pathname);
    const session = loginPathNeedsUserSession(loginKind)
      ? await readLoginSession(req)
      : null;
    if (loginKind === "html-gated" && !session) {
      return loginRedirectResponse(req);
    }
    if (loginKind === "api-gated" && !session) {
      return loginUnauthorizedResponse();
    }
    const isAdminPath =
      pathname === "/admin" ||
      pathname.startsWith("/admin/") ||
      pathname.startsWith("/api/admin/");
    if (!isAdminPath) {
      return loginEnabledPublicResponse(req, costSignals, loginKind);
    }
  }

  const isAdmin = pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/api/admin/");
  if (!isAdmin) {
    if (costSignals) return nextResponseWithCostSignals(req, costSignals);
    const requestHeaders = forwardedRequestHeaders(req, null);
    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    const htmlCacheControl = middlewareHtmlCacheControl(pathname);
    if (htmlCacheControl) {
      response.headers.set("cache-control", htmlCacheControl);
    }
    return response;
  }

  const isLogin =
    pathname === "/admin/login" ||
    pathname === "/api/admin/login";

  if (isLogin) {
    const res = NextResponse.next();
    res.headers.set("cache-control", "private, no-store");
    return res;
  }

  const cookie = req.cookies.get(SESSION_COOKIE_NAME);
  if (!(await verifySessionValue(cookie?.value))) {
    // For API routes, return 401 JSON so the client can react.
    if (pathname.startsWith("/api/admin/")) {
      return NextResponse.json(
        { error: "unauthorized" },
        {
          status: 401,
          headers: { "cache-control": "private, no-store" },
        },
      );
    }
    // For pages, bounce to login with a return-to hint.
    const url = req.nextUrl.clone();
    url.pathname = "/admin/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

async function readLoginSession(req: NextRequest) {
  const value = req.cookies.get(USER_SESSION_COOKIE_NAME)?.value;
  if (!value) return null;
  try {
    return await readUserSession(value);
  } catch {
    return null;
  }
}

function forwardedRequestHeaders(
  req: NextRequest,
  costSignals: CostRequestSignals | null,
): Headers {
  if (costSignals) {
    return stripLoginAccessRequestHeaders(costRequestHeaders(req, costSignals));
  }
  const headers = new Headers(req.headers);
  headers.delete(JFK_REQUEST_ID_HEADER);
  headers.delete(JFK_REQUEST_FINGERPRINT_HEADER);
  headers.delete(JFK_TRAFFIC_CLASS_HEADER);
  headers.delete(JFK_INTERNAL_REQUEST_MARKER_HEADER);
  return stripLoginAccessRequestHeaders(headers);
}

async function loginEnabledPublicResponse(
  req: NextRequest,
  costSignals: CostRequestSignals | null,
  kind: ReturnType<typeof classifyLoginGatePath>,
): Promise<NextResponse> {
  const requestHeaders = forwardedRequestHeaders(req, costSignals);
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  if (costSignals && !isPubliclyCacheableCostApi(req.nextUrl.pathname)) {
    response.headers.set(JFK_REQUEST_ID_HEADER, costSignals.requestId);
  }
  const htmlCacheControl = middlewareHtmlCacheControl(req.nextUrl.pathname);
  if (htmlCacheControl) {
    response.headers.set("cache-control", htmlCacheControl);
  }
  if (
    kind === "document-html" ||
    kind === "document-api" ||
    kind === "document-emails" ||
    kind === "api-gated" ||
    kind === "html-gated"
  ) {
    applyLoginPrivateCacheHeaders(response.headers);
  }
  return response;
}

async function verifyDocumentSearchBot(
  userAgent: string | null,
  req: NextRequest,
): Promise<boolean | undefined> {
  const pathname = req.nextUrl.pathname;
  if (
    !isDocumentWarehousePath(pathname) ||
    isDocumentDisallowedBotUserAgent(userAgent) ||
    !isAllowedSearchBotUserAgent(userAgent)
  ) {
    return undefined;
  }
  return verifyDeclaredSearchBot({
    userAgent,
    clientIp: readTrustedClientIp(req),
  });
}

async function buildCostRequestSignals(
  req: NextRequest,
  options: { searchBotVerified?: boolean } = {},
): Promise<CostRequestSignals> {
  const trustIncomingSignals = await validateInternalRequestMarker(req.headers);
  return {
    requestId:
      (trustIncomingSignals
        ? normalizeRequestId(req.headers.get(JFK_REQUEST_ID_HEADER))
        : "") ||
      createRequestId(),
    requestFingerprint:
      (trustIncomingSignals
        ? normalizeRequestFingerprint(
            req.headers.get(JFK_REQUEST_FINGERPRINT_HEADER),
          )
        : "") || (await buildCostRequestFingerprint(new URL(req.url))),
    trafficClass:
      (trustIncomingSignals
        ? normalizeTrafficClass(req.headers.get(JFK_TRAFFIC_CLASS_HEADER))
        : null) ??
      classifyCostTrafficUserAgent(req.headers.get("user-agent"), {
        searchBotVerified: options.searchBotVerified,
        pathname: req.nextUrl.pathname,
      }),
  };
}

function normalizeTrafficClass(
  value: string | null,
): CostRequestSignals["trafficClass"] | null {
  return COST_TRAFFIC_CLASSES.has(value as CostRequestSignals["trafficClass"])
    ? (value as CostRequestSignals["trafficClass"])
    : null;
}

function nextResponseWithCostSignals(
  req: NextRequest,
  signals: CostRequestSignals,
): NextResponse {
  const requestHeaders = forwardedRequestHeaders(req, signals);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  if (!isPubliclyCacheableCostApi(req.nextUrl.pathname)) {
    response.headers.set(JFK_REQUEST_ID_HEADER, signals.requestId);
  }
  const htmlCacheControl = middlewareHtmlCacheControl(req.nextUrl.pathname);
  if (htmlCacheControl) {
    response.headers.set("cache-control", htmlCacheControl);
  }
  return response;
}

function costRequestHeaders(req: NextRequest, signals: CostRequestSignals): Headers {
  const requestHeaders = new Headers(req.headers);
  requestHeaders.delete(JFK_INTERNAL_REQUEST_MARKER_HEADER);
  requestHeaders.set(JFK_REQUEST_ID_HEADER, signals.requestId);
  requestHeaders.set(
    JFK_REQUEST_FINGERPRINT_HEADER,
    signals.requestFingerprint,
  );
  requestHeaders.set(JFK_TRAFFIC_CLASS_HEADER, signals.trafficClass);
  return requestHeaders;
}

function logCostControlEvent(
  event: "cost_control_block" | "cost_control_rate_limit",
  req: NextRequest,
  signals: CostRequestSignals | null,
  reason?: string,
): void {
  console.info(
    JSON.stringify({
      event,
      path: req.nextUrl.pathname,
      requestId: signals?.requestId ?? null,
      requestFingerprint: signals?.requestFingerprint ?? null,
      trafficClass: signals?.trafficClass ?? "unknown",
      ...(reason ? { reason } : {}),
    }),
  );
}

/**
 * Enforces the configured throttle for warehouse-backed routes.
 *
 * @param req Incoming Next.js request used to derive a client bucket key.
 * @param pathname Request pathname used by readCostRateLimitRule.
 * @returns A 429 response with retry-after/x-ratelimit headers, or null when allowed.
 */
function rateLimitCostSensitiveRequest(
  req: NextRequest,
  pathname: string,
  publicApiV1 = false,
): NextResponse | null {
  const rule = readCostRateLimitRule(pathname);
  if (!rule) return null;

  const now = Date.now();
  pruneExpiredCostRateLimitBuckets(now);

  const key = `${clientIpOrUnknown(req)}:${rule.key}`;
  let bucket = costRateLimitBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + rule.windowMs };
    costRateLimitBuckets.set(key, bucket);
  }

  bucket.count += 1;
  if (bucket.count <= rule.maxRequests) return null;

  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  const headers: Record<string, string> = {
    "cache-control": "no-store",
    "retry-after": String(retryAfterSeconds),
    "x-ratelimit-limit": String(rule.maxRequests),
    "x-ratelimit-remaining": "0",
    "x-ratelimit-reset": new Date(bucket.resetAt).toISOString(),
  };
  if (publicApiV1) {
    return NextResponse.json(
      { error: "too many requests for cost-controlled route" },
      { status: 429, headers: { ...CORS_HEADERS, ...headers } },
    );
  }
  return new NextResponse("too many requests for cost-controlled route", {
    status: 429,
    headers,
  });
}

/**
 * Keeps the shared in-memory costRateLimitBuckets map bounded.
 *
 * First sweeps expired buckets by comparing bucket.resetAt to now, then deletes
 * oldest Map entries until size is <= MAX_COST_RATE_LIMIT_BUCKETS.
 */
function pruneExpiredCostRateLimitBuckets(now: number): void {
  if (costRateLimitBuckets.size <= MAX_COST_RATE_LIMIT_BUCKETS) return;

  for (const [key, bucket] of costRateLimitBuckets) {
    if (bucket.resetAt <= now) costRateLimitBuckets.delete(key);
  }

  while (costRateLimitBuckets.size > MAX_COST_RATE_LIMIT_BUCKETS) {
    const oldestKey = costRateLimitBuckets.keys().next().value;
    if (!oldestKey) return;
    costRateLimitBuckets.delete(oldestKey);
  }
}

/** Test-only: clear the process-local cost-path buckets between cases. */
export function resetCostRateLimitBucketsForTests(): void {
  costRateLimitBuckets.clear();
}

export const config = {
  runtime: "nodejs",
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    "/search/:path*",
    "/api/search/:path*",
    "/document/:path*",
    "/api/document/:path*",
    "/entity/:path*",
    "/api/entity/:path*",
    "/topics/:path*",
    "/topic/:path*",
    "/api/topics/:path*",
    "/api/topic/:path*",
    "/tensions/:path*",
    "/api/open-questions/:path*",
    "/api/corrections/:path*",
    "/compare/:path*",
    "/api/compare/:path*",
    "/graph/:path*",
    "/api/graph/:path*",
    "/api/v1/:path*",
    "/login/:path*",
    "/signup/:path*",
    "/account/:path*",
    "/privacy/:path*",
    "/terms/:path*",
    "/api/auth/:path*",
  ],
};
