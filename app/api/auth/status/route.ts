import { type NextRequest } from "next/server";
import { gatedAuthRoute, noStoreJson } from "@/lib/login-gate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/auth/status
 *
 * Cheap flag probe for prerendered chrome. 404 while the gate is off
 * (same body as every other /api/auth/*). No Firebase, no session read.
 */
async function getStatus(_req: NextRequest) {
  return noStoreJson({ enabled: true }, 200);
}

const methods = gatedAuthRoute({ GET: getStatus });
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
