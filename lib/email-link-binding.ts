/**
 * Prefill hint for the email-link complete form.
 *
 * Short-lived HttpOnly SameSite=Lax `__Host-` cookie storing only the
 * email that requested the link. It is not a nonce: nothing verifies or
 * consumes a one-time token. Completing on another device has no cookie,
 * so the form asks the user to type their email (it does not prefill
 * from the URL). A mismatch is ignored — Firebase's oobCode-to-email
 * check is the real CSRF protection. Cleared after a successful
 * complete, logout, or account delete.
 */
import type { NextResponse } from "next/server";
import { normalizeSignInEmail } from "./auth-config";

const HOST_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};

export const EMAIL_LINK_BINDING_COOKIE_NAME = "__Host-jfk_email_link";
export const EMAIL_LINK_BINDING_MAX_AGE_SEC = 60 * 60;

export type EmailLinkPrefill = {
  email: string;
};

export function createEmailLinkPrefill(email: string): EmailLinkPrefill {
  return { email };
}

export function serializeEmailLinkPrefill(prefill: EmailLinkPrefill): string {
  return Buffer.from(prefill.email, "utf8").toString("base64url");
}

export function parseEmailLinkPrefill(
  cookieValue: string | undefined,
): EmailLinkPrefill | null {
  if (!cookieValue) return null;
  // Legacy cookies were `emailToken.random`. Take the last-dot prefix.
  const token = cookieValue.includes(".")
    ? cookieValue.slice(0, cookieValue.lastIndexOf("."))
    : cookieValue;
  if (!token) return null;
  let emailRaw: string;
  try {
    emailRaw = Buffer.from(token, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const email = normalizeSignInEmail(emailRaw);
  if (!email) return null;
  return { email };
}

export function applyEmailLinkBindingCookie(
  res: NextResponse,
  email: string,
): void {
  const value = serializeEmailLinkPrefill(createEmailLinkPrefill(email));
  res.cookies.set(EMAIL_LINK_BINDING_COOKIE_NAME, value, {
    ...HOST_COOKIE_BASE,
    maxAge: EMAIL_LINK_BINDING_MAX_AGE_SEC,
  });
}

export function clearEmailLinkPrefillCookie(res: NextResponse): void {
  res.cookies.set(EMAIL_LINK_BINDING_COOKIE_NAME, "", {
    ...HOST_COOKIE_BASE,
    maxAge: 0,
  });
}
