import { NextResponse, type NextRequest } from "next/server";
import {
  issueSessionCookie,
  clearedSessionCookie,
  tokenMatches,
} from "@/lib/admin-auth";
import {
  ADMIN_NO_STORE_HEADERS,
  checkAdminLoginRateLimit,
} from "@/lib/admin-session-guard";
import { isTrustedMutationRequest } from "@/lib/auth-csrf";

export const dynamic = "force-dynamic";

const secureCookie = process.env.NODE_ENV === "production";

export async function POST(req: NextRequest) {
  if (!isTrustedMutationRequest(req)) {
    return NextResponse.json(
      { error: "forbidden" },
      { status: 403, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
  const throttled = checkAdminLoginRateLimit(req);
  if (throttled) return throttled;

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "invalid JSON" },
      { status: 400, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json(
      { error: "invalid JSON" },
      { status: 400, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
  const body = rawBody as Record<string, unknown>;
  const token = typeof body.token === "string" ? body.token : "";
  if (!tokenMatches(token)) {
    return NextResponse.json(
      { error: "invalid token" },
      { status: 401, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
  const cookie = await issueSessionCookie();
  const res = NextResponse.json({ ok: true }, { headers: ADMIN_NO_STORE_HEADERS });
  res.cookies.set(cookie.name, cookie.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie,
    path: "/",
    maxAge: cookie.maxAge,
  });
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!isTrustedMutationRequest(req)) {
    return NextResponse.json(
      { error: "forbidden" },
      { status: 403, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
  const cookie = clearedSessionCookie();
  const res = NextResponse.json({ ok: true }, { headers: ADMIN_NO_STORE_HEADERS });
  res.cookies.set(cookie.name, cookie.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie,
    path: "/",
    maxAge: cookie.maxAge,
  });
  return res;
}
