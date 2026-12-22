import { type NextRequest } from "next/server";
import { ACCOUNT_DELETE_CONFIRM } from "@/lib/account-delete";
import { hashedUserId, logAuthEvent, requireTrustedMutation } from "@/lib/auth-request";
import { isAuthTimeFresh } from "@/lib/auth-time";
import { clearEmailLinkPrefillCookie } from "@/lib/email-link-binding";
import { gatedAuthRoute, noStoreJson } from "@/lib/login-gate";
import {
  applySessionCookie,
  clearedUserSessionCookie,
  deleteFirebaseUser,
  readUserSession,
  USER_SESSION_COOKIE_NAME,
} from "@/lib/user-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function postDeleteAccount(req: NextRequest) {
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
  if (body.confirm !== ACCOUNT_DELETE_CONFIRM) {
    return noStoreJson({ error: "confirmation required" }, 400);
  }

  const session = await readUserSession(
    req.cookies.get(USER_SESSION_COOKIE_NAME)?.value,
  );
  if (!session) {
    return noStoreJson({ error: "unauthenticated" }, 401);
  }
  if (!isAuthTimeFresh(session.authTime)) {
    return noStoreJson({ error: "reauthenticate" }, 403);
  }

  try {
    await deleteFirebaseUser(session.uid);
  } catch {
    return noStoreJson({ error: "account could not be deleted" }, 500);
  }

  logAuthEvent("auth_account_delete", {
    userHash: hashedUserId(session.uid),
  });
  const res = noStoreJson({ ok: true }, 200);
  applySessionCookie(res, clearedUserSessionCookie());
  clearEmailLinkPrefillCookie(res);
  return res;
}

const methods = gatedAuthRoute({ POST: postDeleteAccount });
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
