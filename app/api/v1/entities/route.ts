import { type NextRequest } from "next/server";
import { fetchAllEntities } from "@/lib/warehouse";
import { errorResponse, jsonResponse, preflight } from "@/lib/api-v1";
import { denyUnauthorizedPublicApi } from "@/lib/public-api-enforcement";
import {
  warehouseRequestContextForDirectRoute,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

/** GET /api/v1/entities — list all curated entities with counts. */
export async function GET(req: NextRequest) {
  const denied = await denyUnauthorizedPublicApi(req);
  if (denied) return denied;

  try {
    const entities = await withWarehouseRequestContext(
      warehouseRequestContextForDirectRoute(req.headers, "api_v1_entities"),
      () => fetchAllEntities(),
    );
    return jsonResponse({ entities });
  } catch (err) {
    console.error("[api/v1/entities] failed:", err);
    return errorResponse("entity list failed");
  }
}
