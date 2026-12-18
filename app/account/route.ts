import { type NextRequest, NextResponse } from "next/server";
import { gatedAuthRoute, redirectToAuthUi } from "@/lib/login-gate";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { authPublicOrigin } from "@/lib/public-site-url";
import {
  readUserSession,
  USER_SESSION_COOKIE_NAME,
} from "@/lib/user-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function getAccount(req: NextRequest) {
  const session = await readUserSession(
    req.cookies.get(USER_SESSION_COOKIE_NAME)?.value,
  );
  if (!session) {
    const url = new URL("/login?next=%2Faccount", `${authPublicOrigin()}/`);
    return NextResponse.redirect(url, {
      status: 307,
      headers: { "cache-control": NO_STORE_CACHE_CONTROL },
    });
  }
  return redirectToAuthUi(req, "/account/ui");
}

const methods = gatedAuthRoute({ GET: getAccount });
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
