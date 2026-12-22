import { NextResponse } from "next/server";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { fetchOpenQuestionsTopic } from "@/lib/warehouse";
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
    const data = await withWarehouseRequestContext(
      warehouseRequestContextFromHeaders(req.headers, "api_open_questions_slug"),
      () => fetchOpenQuestionsTopic(slug),
    );
    if (!data) {
      return NextResponse.json(
        { error: "Open questions not found for topic" },
        { status: 404, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
      );
    }
    return NextResponse.json(data, {
      headers: {
        "cache-control": "public, s-maxage=300, stale-while-revalidate=1800",
      },
    });
  } catch (err) {
    console.error("[api/open-questions/slug]", err);
    return NextResponse.json(
      { error: "warehouse query failed" },
      { status: 500, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
}
