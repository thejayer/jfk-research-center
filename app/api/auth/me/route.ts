import { type NextRequest } from "next/server";
import {
  applyLoginPrivateCacheHeaders,
  gatedAuthRoute,
  noStoreJson,
} from "@/lib/login-gate";
import {
  readUserSession,
  USER_SESSION_COOKIE_NAME,
} from "@/lib/user-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function getMe(req: NextRequest) {
  const session = await readUserSession(
    req.cookies.get(USER_SESSION_COOKIE_NAME)?.value,
  );
  if (!session) {
    return noStoreJson({ error: "unauthenticated" }, 401);
  }
  const res = noStoreJson(
    {
      uid: session.uid,
      email: session.email,
      emailVerified: session.emailVerified,
    },
    200,
  );
  applyLoginPrivateCacheHeaders(res.headers);
  return res;
}

const methods = gatedAuthRoute({ GET: getMe });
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
