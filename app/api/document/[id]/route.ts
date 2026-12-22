import { NextResponse, type NextRequest } from "next/server";
import { parseChunkParam } from "@/lib/document-reader";
import {
  NO_STORE_CACHE_CONTROL,
  PRIVATE_NO_STORE_CACHE_CONTROL,
} from "@/lib/html-cache-control";
import { readLoginDocumentAccess } from "@/lib/login-access";
import {
  applyLoginPrivateCacheHeaders,
  documentChunkForPreview,
  toDocumentPreview,
} from "@/lib/login-gate";
import { fetchDocument } from "@/lib/warehouse";
import {
  warehouseRequestContextFromHeaders,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";

const DOCUMENT_PUBLIC_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=3600";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const access = await readLoginDocumentAccess(req.headers);
  const chunkOrder = documentChunkForPreview(
    access,
    parseChunkParam(new URL(req.url).searchParams.get("chunk")),
  );
  try {
    const res = await withWarehouseRequestContext(
      warehouseRequestContextFromHeaders(req.headers, "api_document"),
      () => fetchDocument(id, { chunkOrder }),
    );
    if (!res) {
      return NextResponse.json(
        { error: "Document not found" },
        {
          status: 404,
          headers: { "cache-control": NO_STORE_CACHE_CONTROL },
        },
      );
    }
    const payload = access === "preview" ? toDocumentPreview(res) : res;
    const headers = new Headers();
    if (access === "off") {
      headers.set(
        "cache-control",
        res.document.ocrBodyUnavailable
          ? PRIVATE_NO_STORE_CACHE_CONTROL
          : DOCUMENT_PUBLIC_CACHE_CONTROL,
      );
    } else {
      applyLoginPrivateCacheHeaders(headers);
    }
    return NextResponse.json(payload, { headers });
  } catch (err) {
    console.error("[api/document]", err);
    return NextResponse.json(
      { error: "warehouse query failed" },
      { status: 500, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
}
