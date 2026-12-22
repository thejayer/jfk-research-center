import { type NextRequest } from "next/server";
import { fetchDocument } from "@/lib/warehouse";
import {
  errorResponse,
  jsonResponse,
  notFoundResponse,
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
 * GET /api/v1/documents/{naid}
 * Returns the full document record plus related entities and related docs.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ naid: string }> },
) {
  const denied = await denyUnauthorizedPublicApi(req);
  if (denied) return denied;

  const { naid } = await params;
  try {
    const data = await withWarehouseRequestContext(
      warehouseRequestContextFromHeaders(req.headers, "api_v1_document"),
      () => fetchDocument(naid),
    );
    if (!data) return notFoundResponse(`document ${naid} not found`);
    return jsonResponse(data);
  } catch (err) {
    console.error("[api/v1/documents/:naid] failed:", err);
    return errorResponse("document lookup failed");
  }
}
