import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_NO_STORE_HEADERS,
  requireAdminApiSession,
} from "@/lib/admin-session-guard";
import { fetchCorrections, type CorrectionStatus } from "@/lib/warehouse";

export const dynamic = "force-dynamic";

const VALID: CorrectionStatus[] = ["new", "reviewing", "resolved", "rejected"];

export async function GET(req: NextRequest) {
  const denied = await requireAdminApiSession(req);
  if (denied) return denied;

  const url = req.nextUrl;
  const statusRaw = url.searchParams.get("status");
  const status = VALID.find((v) => v === statusRaw);
  const parsedLimit = Number(url.searchParams.get("limit") || "200");
  const limit = Number.isFinite(parsedLimit)
    ? Math.max(1, Math.min(500, Math.floor(parsedLimit)))
    : 200;
  try {
    const data = await fetchCorrections({ status, limit });
    return NextResponse.json(data, { headers: ADMIN_NO_STORE_HEADERS });
  } catch (err) {
    console.error("[api/admin/corrections] fetch failed", err);
    return NextResponse.json(
      { error: "failed to load corrections" },
      { status: 500, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
}
