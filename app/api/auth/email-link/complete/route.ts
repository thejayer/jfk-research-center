import { type NextRequest } from "next/server";
import { AuthConfigError, normalizeSignInEmail } from "@/lib/auth-config";
import {
  logAuthEvent,
  nextFromRequest,
  requestClientIp,
  requireTrustedMutation,
} from "@/lib/auth-request";
import { consumeEmailLinkCompleteIpLimit } from "@/lib/auth-rate-limit";
import { clearEmailLinkPrefillCookie } from "@/lib/email-link-binding";
import { isDisposableEmailAddress } from "@/lib/disposable-email-domains";
import { sessionFromIdToken } from "@/lib/finish-sign-in";
import {
  isEmailLinkClientError,
  signInWithEmailLinkCode,
} from "@/lib/identity-toolkit";
import { gatedAuthRoute, noStoreJson } from "@/lib/login-gate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const AUTH_REASON_RE = /^[A-Za-z0-9._-]{1,80}$/;

/** Error class only. Never email, tokens, oobCode, or other PII. */
function emailLinkCompleteFailedReason(error: unknown): string {
  if (error instanceof AuthConfigError) return "config";
  if (
    error &&
    typeof error === "object" &&
    "name" in error &&
    (error as { name: unknown }).name === "IdentityToolkitError" &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string" &&
    AUTH_REASON_RE.test((error as { code: string }).code)
  ) {
    return (error as { code: string }).code;
  }
  return "provider";
}

function logEmailLinkCompleteFailed(status: 401 | 503, error: unknown): void {
  logAuthEvent("auth_email_link_complete_failed", {
    status,
    reason: emailLinkCompleteFailedReason(error),
  });
}

async function postEmailComplete(req: NextRequest) {
  const csrf = requireTrustedMutation(req);
  if (csrf) return csrf;

  const ipLimit = consumeEmailLinkCompleteIpLimit(requestClientIp(req));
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

  const email = normalizeSignInEmail(body.email);
  const oobCode = typeof body.oobCode === "string" ? body.oobCode.trim() : "";
  if (!email || !oobCode) {
    return noStoreJson({ error: "invalid sign-in link" }, 400);
  }

  if (isDisposableEmailAddress(email)) {
    logEmailLinkCompleteFailed(401, { name: "IdentityToolkitError", code: "disposable" });
    return noStoreJson({ error: "sign-in failed" }, 401);
  }

  try {
    const signedIn = await signInWithEmailLinkCode(email, oobCode);
    const res = await sessionFromIdToken({
      idToken: signedIn.idToken,
      uid: signedIn.localId,
      event: "auth_email_link_complete",
      isNewUser: signedIn.isNewUser,
      body: { next: nextFromRequest(req, body.next) },
    });
    clearEmailLinkPrefillCookie(res);
    return res;
  } catch (error) {
    if (isEmailLinkClientError(error)) {
      logEmailLinkCompleteFailed(401, error);
      return noStoreJson({ error: "sign-in failed" }, 401);
    }
    logEmailLinkCompleteFailed(503, error);
    return noStoreJson({ error: "sign-in is unavailable" }, 503);
  }
}

const methods = gatedAuthRoute({ POST: postEmailComplete });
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
