import { NextResponse } from "next/server";
import { AuthConfigError } from "./auth-config";
import { hashedUserId, logAuthEvent } from "./auth-request";
import { noStoreJson } from "./login-gate";
import {
  applySessionCookie,
  mintSessionCookie,
} from "./user-session";

export async function sessionFromIdToken(input: {
  idToken: string;
  uid: string;
  event: string;
  isNewUser?: boolean;
  body?: Record<string, unknown>;
}): Promise<NextResponse> {
  try {
    const cookie = await mintSessionCookie(input.idToken);
    const res = noStoreJson({ ok: true, ...input.body }, 200);
    applySessionCookie(res, cookie);
    logAuthEvent(input.event, {
      userHash: hashedUserId(cookie.uid || input.uid),
      isNewUser: input.isNewUser ?? false,
    });
    return res;
  } catch (error) {
    if (error instanceof AuthConfigError) {
      return noStoreJson({ error: "sign-in is unavailable" }, 503);
    }
    return noStoreJson({ error: "sign-in failed" }, 401);
  }
}

/**
 * Mints the session cookie onto an existing redirect response.
 */
export async function applyMintedSession(
  res: NextResponse,
  input: { idToken: string; uid: string; event: string },
): Promise<NextResponse | null> {
  try {
    const cookie = await mintSessionCookie(input.idToken);
    applySessionCookie(res, cookie);
    logAuthEvent(input.event, {
      userHash: hashedUserId(cookie.uid || input.uid),
    });
    return res;
  } catch {
    return null;
  }
}
