import { type NextRequest } from "next/server";
import { AuthConfigError, normalizeSignInEmail } from "@/lib/auth-config";
import {
  logAuthEvent,
  nextFromRequest,
  publicRequestOrigin,
  requestClientIp,
  requireTrustedMutation,
} from "@/lib/auth-request";
import {
  consumeEmailLinkEmailLimit,
  consumeEmailLinkIpLimit,
  padEmailLinkResponse,
} from "@/lib/auth-rate-limit";
import { applyEmailLinkBindingCookie } from "@/lib/email-link-binding";
import { isDisposableEmailAddress } from "@/lib/disposable-email-domains";
import { sendEmailSignInLink } from "@/lib/identity-toolkit";
import { gatedAuthRoute, noStoreJson } from "@/lib/login-gate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const GENERIC_OK = { ok: true as const };

const AUTH_REASON_RE = /^[A-Za-z0-9._-]{1,80}$/;

/** Error class only. Never email, tokens, or other PII. */
function emailLinkSendFailedReason(error: unknown): string {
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

/**
 * POST /api/auth/email-link
 *
 * Sends a Firebase email sign-in link. After a valid email, the 200
 * body, status, and binding-cookie presence are the same whether the
 * address is new, registered, denylisted, per-email throttled, or the
 * provider call failed (anti-enumeration). Per-IP over the starting
 * limit of 5 / 10 minutes is 429 JSON — that matches other auth JSON
 * errors and the cost-path 429 status, and it does not leak anything
 * about a particular address. Per-email over 3 / hour stays a generic
 * 200.
 */
async function postEmailLink(req: NextRequest) {
  const csrf = requireTrustedMutation(req);
  if (csrf) return csrf;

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
  if (!email) {
    return noStoreJson({ error: "invalid email" }, 400);
  }

  const ipLimit = consumeEmailLinkIpLimit(requestClientIp(req));
  if (!ipLimit.allowed) {
    const res = noStoreJson({ error: "too many requests" }, 429);
    res.headers.set("retry-after", String(ipLimit.retryAfterSec));
    return res;
  }

  const startedAt = Date.now();
  const next = nextFromRequest(req, body.next);
  const origin = publicRequestOrigin();
  const continueUrl = new URL("/login/complete", origin);
  if (next !== "/") continueUrl.searchParams.set("next", next);

  const skipSend =
    isDisposableEmailAddress(email) ||
    !consumeEmailLinkEmailLimit(email).allowed;

  if (!skipSend) {
    try {
      await sendEmailSignInLink(email, continueUrl.toString());
    } catch (error) {
      logAuthEvent("auth_email_link_send_failed", {
        reason: emailLinkSendFailedReason(error),
      });
    }
  }

  logAuthEvent("auth_email_link_send");
  await padEmailLinkResponse(startedAt);
  const res = noStoreJson(GENERIC_OK, 200);
  applyEmailLinkBindingCookie(res, email);
  return res;
}

const methods = gatedAuthRoute({ POST: postEmailLink });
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
