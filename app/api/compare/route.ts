import { NextResponse, type NextRequest } from "next/server";
import { PUBLIC_ROUTE_CACHE_CONTROL, RECORD_ID_RE } from "@/lib/constants";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { isLoginGateEnabled } from "@/lib/login-flag";
import { applyLoginPrivateCacheHeaders } from "@/lib/login-gate";
import { fetchCompare } from "@/lib/warehouse";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const recordId = url.searchParams.get("record")?.trim();

  if (!recordId) {
    return NextResponse.json(
      { error: "record query parameter is required" },
      { status: 400, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
  if (!RECORD_ID_RE.test(recordId)) {
    return NextResponse.json(
      { error: "record query parameter is malformed" },
      { status: 400, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }

  try {
    const data = await fetchCompare(recordId);
    if (!data) {
      return NextResponse.json(
        { error: "Compare fixture not found" },
        { status: 404, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
      );
    }
    const headers = new Headers();
    if (isLoginGateEnabled()) {
      applyLoginPrivateCacheHeaders(headers);
    } else {
      headers.set("cache-control", PUBLIC_ROUTE_CACHE_CONTROL);
    }
    return NextResponse.json(data, { headers });
  } catch (err) {
    console.error("[api/compare] failed:", err);
    return NextResponse.json(
      { error: "warehouse compare failed" },
      { status: 500, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
}
