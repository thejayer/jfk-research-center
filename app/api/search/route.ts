import { NextResponse, type NextRequest } from "next/server";
import { parsePhrase, parseSearchSort } from "@/lib/search";
import { fetchSearch } from "@/lib/warehouse";
import type { ConfidenceLevel } from "@/lib/api-types";
import { isSemanticSearchDisabled } from "@/lib/cost-controls";
import { isLoginGateEnabled } from "@/lib/login-flag";
import { applyLoginPrivateCacheHeaders } from "@/lib/login-gate";
import {
  warehouseRequestContextFromHeaders,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";

function multi(u: URL, key: string): string[] {
  return u.searchParams.getAll(key).filter(Boolean);
}

function parseIntOrNull(v: string | null): number | null {
  if (!v) return null;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const modeRaw = url.searchParams.get("mode");
  const mode =
    modeRaw === "mention"
      ? "mention"
      : modeRaw === "semantic"
        ? "semantic"
        : "document";

  if (mode === "semantic" && isSemanticSearchDisabled()) {
    return NextResponse.json(
      { error: "semantic search temporarily disabled" },
      {
        status: 503,
        headers: { "cache-control": "no-store" },
      },
    );
  }

  const sort = parseSearchSort(mode, url.searchParams.get("sort"));
  const phrase = parsePhrase(mode, url.searchParams.get("field"), sort);
  const filters = {
    ...(phrase ? { phrase } : {}),
    ...(sort !== "relevance" ? { sort } : {}),
    agencies: multi(url, "agency"),
    yearFrom: parseIntOrNull(url.searchParams.get("yearFrom")),
    yearTo: parseIntOrNull(url.searchParams.get("yearTo")),
    entities: multi(url, "entity"),
    graphMatch: url.searchParams.get("match") === "graph" && url.searchParams.has("entity"),
    topics: multi(url, "topic"),
    releaseSets: multi(url, "releaseSet"),
    documentTypes: multi(url, "documentType"),
    confidence: multi(url, "confidence") as ConfidenceLevel[],
  };

  const offsetRaw = parseIntOrNull(url.searchParams.get("offset"));
  const offset = offsetRaw && offsetRaw > 0 ? offsetRaw : 0;
  const limitRaw = parseIntOrNull(url.searchParams.get("limit"));
  const limit = limitRaw && limitRaw > 0 && limitRaw <= 200 ? limitRaw : undefined;
  const requestContext = warehouseRequestContextFromHeaders(
    req.headers,
    "api_search",
    mode,
  );

  try {
    const data = await withWarehouseRequestContext(requestContext, () =>
      fetchSearch({ query: q, mode, filters, limit, offset })
    );
    const headers = new Headers();
    if (isLoginGateEnabled()) {
      applyLoginPrivateCacheHeaders(headers);
    } else {
      headers.set(
        "cache-control",
        "public, s-maxage=300, stale-while-revalidate=300",
      );
    }
    return NextResponse.json(data, { headers });
  } catch (err) {
    console.error("[api/search] failed:", err);
    return NextResponse.json(
      { error: "warehouse search failed" },
      {
        status: 503,
        headers: { "cache-control": "no-store" },
      },
    );
  }
}
