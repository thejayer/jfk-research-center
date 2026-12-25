import { NextResponse, type NextRequest } from "next/server";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { fetchEntity } from "@/lib/warehouse";
import {
  warehouseRequestContextFromHeaders,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  try {
    const res = await withWarehouseRequestContext(
      warehouseRequestContextFromHeaders(req.headers, "api_entity"),
      () => fetchEntity(slug),
    );
    if (!res) {
      return NextResponse.json(
        { error: "Entity not found" },
        { status: 404, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
      );
    }
    const degraded = Boolean(
      res.topicCountsUnavailable ||
        res.mentionExcerptsFellBack ||
        res.detailsUnavailable,
    );
    return NextResponse.json(res, {
      headers: {
        "cache-control": degraded
          ? NO_STORE_CACHE_CONTROL
          : "public, s-maxage=300, stale-while-revalidate=1800",
      },
    });
  } catch (err) {
    console.error("[api/entity]", err);
    return NextResponse.json(
      { error: "warehouse query failed" },
      { status: 500, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
}
