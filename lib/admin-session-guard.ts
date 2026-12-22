import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import {
  sanitizeAdminNextPath,
  SESSION_COOKIE_NAME,
  verifySessionValue,
} from "./admin-auth";
import { isTrustedMutationRequest } from "./auth-csrf";
import { clientIpOrUnknown } from "./client-ip";

export const ADMIN_NO_STORE_HEADERS = {
  "cache-control": "private, no-store",
} as const;

const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_BUCKETS = 2000;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function checkAdminLoginRateLimit(req: NextRequest): NextResponse | null {
  const now = Date.now();
  if (loginAttempts.size > MAX_BUCKETS) {
    for (const [key, bucket] of loginAttempts) {
      if (bucket.resetAt <= now) loginAttempts.delete(key);
    }
    while (loginAttempts.size > MAX_BUCKETS) {
      const oldest = loginAttempts.keys().next().value;
      if (oldest === undefined) break;
      loginAttempts.delete(oldest);
    }
  }
  const key = clientIpOrUnknown(req);
  let bucket = loginAttempts.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + LOGIN_WINDOW_MS };
    loginAttempts.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count <= MAX_LOGIN_ATTEMPTS) return null;
  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return NextResponse.json(
    { error: "too many login attempts" },
    {
      status: 429,
      headers: {
        ...ADMIN_NO_STORE_HEADERS,
        "retry-after": String(retryAfter),
      },
    },
  );
}

/** Test-only helper to clear process-local admin login throttle state. */
export function resetAdminLoginRateLimitForTests(): void {
  loginAttempts.clear();
}

export async function requireAdminApiSession(
  req: NextRequest,
  opts: { requireCsrf?: boolean } = {},
): Promise<NextResponse | null> {
  if (opts.requireCsrf && !isTrustedMutationRequest(req)) {
    return NextResponse.json(
      { error: "forbidden" },
      { status: 403, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
  const cookie = req.cookies.get(SESSION_COOKIE_NAME);
  if (!(await verifySessionValue(cookie?.value))) {
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
  return null;
}

export async function requireAdminPageSession(
  currentPath: string,
): Promise<void> {
  const cookieStore = await cookies();
  const cookie = cookieStore.get(SESSION_COOKIE_NAME);
  if (!(await verifySessionValue(cookie?.value))) {
    const next = sanitizeAdminNextPath(currentPath);
    redirect(`/admin/login?next=${encodeURIComponent(next)}`);
  }
}
