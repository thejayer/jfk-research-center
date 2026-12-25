import { NextResponse, type NextRequest } from "next/server";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { fetchBibliographyIndex } from "@/lib/warehouse";
import {
  warehouseRequestContextForDirectRoute,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const data = await withWarehouseRequestContext(
      warehouseRequestContextForDirectRoute(req.headers, "api_bibliography"),
      () => fetchBibliographyIndex(),
    );
    return NextResponse.json(data, {
      headers: {
        "cache-control": "public, s-maxage=600, stale-while-revalidate=3600",
      },
    });
  } catch (err) {
    console.error("[api/bibliography] failed:", err);
    return NextResponse.json(
      { error: "warehouse query failed" },
      { status: 500, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
}
