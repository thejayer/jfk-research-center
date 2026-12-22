import { NextResponse } from "next/server";
import {
  NO_STORE_CACHE_CONTROL,
  PRIVATE_NO_STORE_CACHE_CONTROL,
} from "@/lib/html-cache-control";
import { fetchTopic } from "@/lib/warehouse";
import {
  warehouseRequestContextFromHeaders,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  try {
    const res = await withWarehouseRequestContext(
      warehouseRequestContextFromHeaders(req.headers, "api_topic"),
      () => fetchTopic(slug),
    );
    if (!res) {
      return NextResponse.json(
        { error: "Topic not found" },
        { status: 404, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
      );
    }
    return NextResponse.json(res, {
      headers: {
        "cache-control": res.editorialDegraded
          ? PRIVATE_NO_STORE_CACHE_CONTROL
          : "public, s-maxage=300, stale-while-revalidate=1800",
      },
    });
  } catch (err) {
    console.error("[api/topic]", err);
    return NextResponse.json(
      { error: "warehouse query failed" },
      { status: 500, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
}
