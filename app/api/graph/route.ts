import { NextResponse, type NextRequest } from "next/server";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { isLoginGateEnabled } from "@/lib/login-flag";
import { applyLoginPrivateCacheHeaders } from "@/lib/login-gate";
import { fetchEntityCooccurrence } from "@/lib/warehouse";
import {
  warehouseRequestContextFromHeaders,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";

const GRAPH_PUBLIC_CACHE_CONTROL =
  "public, s-maxage=300, stale-while-revalidate=300";

function parseClampedInt(
  v: string | null,
  min: number,
  max: number,
): number | undefined {
  if (!v) return undefined;
  const n = parseInt(v, 10);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(min, Math.min(max, n));
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  try {
    const requestContext = warehouseRequestContextFromHeaders(
      req.headers,
      "api_graph",
    );
    const data = await withWarehouseRequestContext(requestContext, () =>
      fetchEntityCooccurrence({
        yearFrom: parseClampedInt(url.searchParams.get("yearFrom"), 1900, 2100),
        yearTo: parseClampedInt(url.searchParams.get("yearTo"), 1900, 2100),
        minCount: parseClampedInt(url.searchParams.get("minCount"), 1, 1000),
      }),
    );
    const headers = new Headers();
    if (isLoginGateEnabled()) {
      applyLoginPrivateCacheHeaders(headers);
    } else {
      headers.set("cache-control", GRAPH_PUBLIC_CACHE_CONTROL);
    }
    return NextResponse.json(data, { headers });
  } catch (err) {
    console.error("[api/graph] failed:", err);
    return NextResponse.json(
      { error: "graph payload failed" },
      {
        status: 500,
        headers: { "cache-control": NO_STORE_CACHE_CONTROL },
      },
    );
  }
}
