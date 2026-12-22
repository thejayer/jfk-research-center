import { type NextRequest } from "next/server";
import { fetchEntity } from "@/lib/warehouse";
import {
  errorResponse,
  jsonResponse,
  notFoundResponse,
  preflight,
} from "@/lib/api-v1";
import { denyUnauthorizedPublicApi } from "@/lib/public-api-enforcement";
import {
  warehouseRequestContextForDirectRoute,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

/**
 * GET /api/v1/entities/{id}
 * `id` is the entity slug (e.g. "oswald", "warren-commission").
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await denyUnauthorizedPublicApi(req);
  if (denied) return denied;

  const { id } = await params;
  try {
    const data = await withWarehouseRequestContext(
      warehouseRequestContextForDirectRoute(req.headers, "api_v1_entity"),
      () => fetchEntity(id),
    );
    if (!data) return notFoundResponse(`entity ${id} not found`);
    return jsonResponse(data);
  } catch (err) {
    console.error("[api/v1/entities/:id] failed:", err);
    return errorResponse("entity lookup failed");
  }
}
