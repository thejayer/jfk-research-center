import { type NextRequest } from "next/server";
import { fetchAllTopics } from "@/lib/warehouse";
import { errorResponse, jsonResponse, preflight } from "@/lib/api-v1";
import { denyUnauthorizedPublicApi } from "@/lib/public-api-enforcement";
import {
  warehouseRequestContextForDirectRoute,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

/** GET /api/v1/topics — list the curated topic catalog. */
export async function GET(req: NextRequest) {
  const denied = await denyUnauthorizedPublicApi(req);
  if (denied) return denied;

  try {
    const topics = await withWarehouseRequestContext(
      warehouseRequestContextForDirectRoute(req.headers, "api_v1_topics"),
      () => fetchAllTopics(),
    );
    return jsonResponse({ topics });
  } catch (err) {
    console.error("[api/v1/topics] failed:", err);
    return errorResponse("topic list failed");
  }
}
