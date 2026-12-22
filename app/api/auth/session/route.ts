import { type NextRequest } from "next/server";
import { sessionFromIdToken } from "@/lib/finish-sign-in";
import { gatedAuthRoute, noStoreJson } from "@/lib/login-gate";
import { requestClientIp, requireTrustedMutation } from "@/lib/auth-request";
import { consumeSessionMintIpLimit } from "@/lib/auth-rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/auth/session
 *
 * Verifies a Firebase ID token and mints `__Host-jfk_session`.
 * Browser clients in this PR never obtain an ID token; email-link and
 * Google routes mint the cookie themselves. This endpoint remains the
 * session-creation primitive.
 */
async function postSession(req: NextRequest) {
  const csrf = requireTrustedMutation(req);
  if (csrf) return csrf;

  const ipLimit = consumeSessionMintIpLimit(requestClientIp(req));
  if (!ipLimit.allowed) {
    const res = noStoreJson({ error: "too many requests" }, 429);
    res.headers.set("retry-after", String(ipLimit.retryAfterSec));
    return res;
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return noStoreJson({ error: "invalid JSON" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return noStoreJson({ error: "invalid JSON" }, 400);
  }
  const idToken = typeof body.idToken === "string" ? body.idToken : "";
  if (!idToken.trim()) {
    return noStoreJson({ error: "missing id token" }, 400);
  }

  return sessionFromIdToken({
    idToken,
    uid: "session",
    event: "auth_session_mint",
  });
}

const methods = gatedAuthRoute({ POST: postSession });
export async function GET(req: NextRequest) {
  return methods.GET(req);
}
export async function HEAD(req: NextRequest) {
  return methods.HEAD(req);
}
export async function POST(req: NextRequest) {
  return methods.POST(req);
}
export async function PUT(req: NextRequest) {
  return methods.PUT(req);
}
export async function PATCH(req: NextRequest) {
  return methods.PATCH(req);
}
export async function DELETE(req: NextRequest) {
  return methods.DELETE(req);
}
export async function OPTIONS(req: NextRequest) {
  return methods.OPTIONS(req);
}
