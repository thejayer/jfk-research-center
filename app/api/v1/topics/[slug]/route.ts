import { type NextRequest } from "next/server";
import { fetchTopic } from "@/lib/warehouse";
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

/** GET /api/v1/topics/{slug} — full topic record. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const denied = await denyUnauthorizedPublicApi(req);
  if (denied) return denied;

  const { slug } = await params;
  try {
    const data = await withWarehouseRequestContext(
      warehouseRequestContextForDirectRoute(req.headers, "api_v1_topic"),
      () => fetchTopic(slug),
    );
    if (!data) return notFoundResponse(`topic ${slug} not found`);
    return jsonResponse(data);
  } catch (err) {
    console.error("[api/v1/topics/:slug] failed:", err);
    return errorResponse("topic lookup failed");
  }
}
