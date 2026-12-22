import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_NO_STORE_HEADERS,
  requireAdminApiSession,
} from "@/lib/admin-session-guard";
import { fetchOcrProgress } from "@/lib/warehouse";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = await requireAdminApiSession(req);
  if (denied) return denied;

  try {
    const data = await fetchOcrProgress();
    return NextResponse.json(data, { headers: ADMIN_NO_STORE_HEADERS });
  } catch (err) {
    console.error("[api/admin/ocr-progress] failed", err);
    return NextResponse.json(
      { error: "failed to load OCR progress" },
      { status: 500, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
}
