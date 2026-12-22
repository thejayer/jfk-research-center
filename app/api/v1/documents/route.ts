import { type NextRequest } from "next/server";
import { fetchSearch } from "@/lib/warehouse";
import { parseSearchSort } from "@/lib/search";
import type { ConfidenceLevel } from "@/lib/api-types";
import {
  errorResponse,
  jsonResponse,
  parseIntOrNull,
  preflight,
} from "@/lib/api-v1";
import { denyUnauthorizedPublicApi } from "@/lib/public-api-enforcement";
import {
  warehouseRequestContextFromHeaders,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

/**
 * GET /api/v1/documents
 *   ?q=          full-text query over title/description/OCR; a query starting
 *                with an uppercase known document-type label ("MEMORANDUM: …")
 *                matches titles only (exact, prefix, or contained phrase)
 *   &topic=      (repeatable) topic slug filter
 *   &entity=     (repeatable) entity id filter
 *   &agency=     (repeatable) agency name filter
 *   &releaseSet= (repeatable) release batch filter (e.g. 2025, 2017-2018)
 *   &documentType= (repeatable) normalized document type bucket
 *   &sort=       relevance | oldest | newest
 *   &yearFrom=&yearTo= inclusive event-date range (YYYY)
 *   &limit=      1..200 (default 50)
 *
 * Response shape matches the internal /api/search payload so OpenAPI
 * consumers get the same facet data the web UI uses.
 */
export async function GET(req: NextRequest) {
  const denied = await denyUnauthorizedPublicApi(req);
  if (denied) return denied;
  const url = new URL(req.url);

  const limit = Math.max(
    1,
    Math.min(200, parseIntOrNull(url.searchParams.get("limit")) ?? 50),
  );
  const sort = parseSearchSort("document", url.searchParams.get("sort"));

  const filters = {
    ...(sort !== "relevance" ? { sort } : {}),
    agencies: url.searchParams.getAll("agency").filter(Boolean),
    yearFrom: parseIntOrNull(url.searchParams.get("yearFrom")),
    yearTo: parseIntOrNull(url.searchParams.get("yearTo")),
    entities: url.searchParams.getAll("entity").filter(Boolean),
    topics: url.searchParams.getAll("topic").filter(Boolean),
    releaseSets: url.searchParams.getAll("releaseSet").filter(Boolean),
    documentTypes: url.searchParams.getAll("documentType").filter(Boolean),
    confidence: url.searchParams
      .getAll("confidence")
      .filter(Boolean) as ConfidenceLevel[],
  };
  const requestContext = warehouseRequestContextFromHeaders(
    req.headers,
    "api_v1_documents",
    "document",
  );

  try {
    const data = await withWarehouseRequestContext(requestContext, () =>
      fetchSearch({
        query: url.searchParams.get("q") ?? "",
        mode: "document",
        filters,
        limit,
      })
    );
    return jsonResponse(data);
  } catch (err) {
    console.error("[api/v1/documents] failed:", err);
    return errorResponse("document search failed", 503);
  }
}
