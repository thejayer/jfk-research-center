import { NextResponse } from "next/server";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { getMediaAsset } from "@/lib/media-assets";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const asset = getMediaAsset(id);
  if (!asset) {
    return NextResponse.json(
      { error: "Media asset not found" },
      { status: 404, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
  return NextResponse.json(asset, {
    headers: {
      "cache-control": "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
