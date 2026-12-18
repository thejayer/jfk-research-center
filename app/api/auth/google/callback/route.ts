import { type NextRequest, NextResponse } from "next/server";
import {
  clearOAuthCookies,
  OAUTH_NEXT_COOKIE_NAME,
  OAUTH_STATE_COOKIE_NAME,
  oauthStateMatches,
  publicRequestOrigin,
} from "@/lib/auth-request";
import { applyMintedSession } from "@/lib/finish-sign-in";
import {
  exchangeGoogleAuthorizationCode,
  signInWithGoogleIdToken,
} from "@/lib/identity-toolkit";
import { gatedAuthRoute } from "@/lib/login-gate";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { authPublicOrigin } from "@/lib/public-site-url";
import { safeUserNextPath } from "@/lib/user-next-path";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function authOriginUrl(path: string): URL {
  let url: URL;
  try {
    url = new URL(path, `${authPublicOrigin()}/`);
  } catch {
    url = new URL("/login", `${authPublicOrigin()}/`);
  }
  if (/[\r\n\0]/.test(url.toString())) {
    url = new URL("/login", `${authPublicOrigin()}/`);
  }
  return url;
}

function redirectToLogin(error: string, nextPath: string) {
  const url = authOriginUrl("/login");
  url.searchParams.set("error", error);
  if (nextPath !== "/") url.searchParams.set("next", nextPath);
  if (/[\r\n\0]/.test(url.toString())) {
    url.search = "?error=google";
  }
  const res = NextResponse.redirect(url, {
    status: 302,
    headers: { "cache-control": NO_STORE_CACHE_CONTROL },
  });
  clearOAuthCookies(res);
  return res;
}

/**
 * GET /api/auth/google/callback
 *
 * Cross-site return from Google. CSRF is the OAuth `state` cookie, not
 * Origin (Google's navigation is cross-site).
 */
async function getGoogleCallback(req: NextRequest) {
  const nextPath = safeUserNextPath(
    req.cookies.get(OAUTH_NEXT_COOKIE_NAME)?.value,
  );
  const expectedState = req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value ?? "";
  const returnedState = req.nextUrl.searchParams.get("state") ?? "";
  const code = req.nextUrl.searchParams.get("code") ?? "";
  const oauthError = req.nextUrl.searchParams.get("error");

  if (oauthError || !code) {
    return redirectToLogin("google", nextPath);
  }
  if (!oauthStateMatches(expectedState, returnedState)) {
    return redirectToLogin("google", nextPath);
  }

  const origin = publicRequestOrigin();
  const redirectUri = `${origin}/api/auth/google/callback`;

  try {
    const googleIdToken = await exchangeGoogleAuthorizationCode({
      code,
      redirectUri,
    });
    const signedIn = await signInWithGoogleIdToken(googleIdToken, redirectUri);
    const dest = authOriginUrl(nextPath);
    const res = NextResponse.redirect(dest, {
      status: 302,
      headers: { "cache-control": NO_STORE_CACHE_CONTROL },
    });
    clearOAuthCookies(res);
    const minted = await applyMintedSession(res, {
      idToken: signedIn.idToken,
      uid: signedIn.localId,
      event: "auth_google_sign_in",
    });
    return minted ?? redirectToLogin("google", nextPath);
  } catch {
    return redirectToLogin("google", nextPath);
  }
}

const methods = gatedAuthRoute({ GET: getGoogleCallback });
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
