import { type NextRequest } from "next/server";
import { requireTrustedMutation, hashedUserId, logAuthEvent } from "@/lib/auth-request";
import { clearEmailLinkPrefillCookie } from "@/lib/email-link-binding";
import { gatedAuthRoute, noStoreJson } from "@/lib/login-gate";
import {
  applySessionCookie,
  clearedUserSessionCookie,
  readUserSession,
  revokeUserRefreshTokens,
  USER_SESSION_COOKIE_NAME,
} from "@/lib/user-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function postLogout(req: NextRequest) {
  const csrf = requireTrustedMutation(req);
  if (csrf) return csrf;

  const raw = req.cookies.get(USER_SESSION_COOKIE_NAME)?.value;
  const session = await readUserSession(raw);
  if (session) {
    await revokeUserRefreshTokens(session.uid);
    logAuthEvent("auth_logout", { userHash: hashedUserId(session.uid) });
  }

  const res = noStoreJson({ ok: true }, 200);
  applySessionCookie(res, clearedUserSessionCookie());
  clearEmailLinkPrefillCookie(res);
  return res;
}

const methods = gatedAuthRoute({ POST: postLogout });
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
