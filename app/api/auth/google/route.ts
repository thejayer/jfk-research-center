import { type NextRequest, NextResponse } from "next/server";
import { AuthConfigError } from "@/lib/auth-config";
import {
  applyOAuthCookies,
  createOAuthState,
  nextFromRequest,
  publicRequestOrigin,
} from "@/lib/auth-request";
import { googleAuthorizationUrl } from "@/lib/identity-toolkit";
import { gatedAuthRoute, noStoreJson } from "@/lib/login-gate";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/auth/google
 *
 * Top-level redirect to Google OAuth. The browser does not call Google
 * APIs itself; this handler issues the 302.
 */
async function getGoogle(req: NextRequest) {
  const next = nextFromRequest(req);
  const origin = publicRequestOrigin();
  const redirectUri = `${origin}/api/auth/google/callback`;
  const state = createOAuthState();

  try {
    const location = googleAuthorizationUrl({ redirectUri, state });
    const res = NextResponse.redirect(location, {
      status: 302,
      headers: { "cache-control": NO_STORE_CACHE_CONTROL },
    });
    applyOAuthCookies(res, state, next);
    return res;
  } catch (error) {
    if (error instanceof AuthConfigError) {
      return noStoreJson({ error: "sign-in is unavailable" }, 503);
    }
    return noStoreJson({ error: "sign-in failed" }, 500);
  }
}

const methods = gatedAuthRoute({ GET: getGoogle });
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
