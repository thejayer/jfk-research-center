import { NextResponse, type NextRequest } from "next/server";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { fetchAllEntities } from "@/lib/warehouse";
import {
  warehouseRequestContextForDirectRoute,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const entities = await withWarehouseRequestContext(
      warehouseRequestContextForDirectRoute(req.headers, "api_entities"),
      () => fetchAllEntities(),
    );
    return NextResponse.json(
      { entities },
      {
        headers: {
          "cache-control": "public, s-maxage=600, stale-while-revalidate=3600",
        },
      },
    );
  } catch (err) {
    console.error("[api/entities] failed:", err);
    return NextResponse.json(
      { error: "warehouse query failed" },
      { status: 500, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
}
