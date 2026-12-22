import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_NO_STORE_HEADERS,
  requireAdminApiSession,
} from "@/lib/admin-session-guard";
import { fetchRedactionQueue } from "@/lib/warehouse";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = await requireAdminApiSession(req);
  if (denied) return denied;

  const parsedLimit = Number(req.nextUrl.searchParams.get("limit") || "100");
  const limit = Number.isFinite(parsedLimit)
    ? Math.max(1, Math.min(500, Math.floor(parsedLimit)))
    : 100;
  try {
    const data = await fetchRedactionQueue(limit);
    return NextResponse.json(data, { headers: ADMIN_NO_STORE_HEADERS });
  } catch (err) {
    console.error("[api/admin/redactions] queue fetch failed", err);
    return NextResponse.json(
      { error: "failed to load queue" },
      { status: 500, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
}
