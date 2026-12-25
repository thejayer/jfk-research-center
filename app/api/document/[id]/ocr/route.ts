import { NextResponse, type NextRequest } from "next/server";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { readLoginDocumentAccess } from "@/lib/login-access";
import {
  applyLoginPrivateCacheHeaders,
  LOGIN_UNAUTHORIZED_BODY,
} from "@/lib/login-gate";
import { fetchDocumentOcrPage } from "@/lib/warehouse";
import {
  warehouseRequestContextFromHeaders,
  withWarehouseRequestContext,
} from "@/lib/warehouse-request-context";

export const dynamic = "force-dynamic";

const OCR_PUBLIC_CACHE_CONTROL =
  "public, s-maxage=300, stale-while-revalidate=1800";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const access = await readLoginDocumentAccess(req.headers);
  if (access === "preview") {
    return NextResponse.json(LOGIN_UNAUTHORIZED_BODY, {
      status: 401,
      headers: {
        "cache-control": NO_STORE_CACHE_CONTROL,
        vary: "Cookie",
      },
    });
  }
  const rawChunk = new URL(req.url).searchParams.get("chunk");
  const chunkOrder =
    rawChunk != null && /^-?\d+$/.test(rawChunk) ? Number(rawChunk) : null;

  try {
    const res = await withWarehouseRequestContext(
      warehouseRequestContextFromHeaders(req.headers, "api_document_ocr"),
      () => fetchDocumentOcrPage(id, chunkOrder),
    );
    if (!res) {
      return NextResponse.json(
        { error: "OCR page not found" },
        {
          status: 404,
          headers: { "cache-control": NO_STORE_CACHE_CONTROL },
        },
      );
    }
    const headers = new Headers();
    if (access === "off") {
      headers.set(
        "cache-control",
        res.ocrBodyUnavailable ? NO_STORE_CACHE_CONTROL : OCR_PUBLIC_CACHE_CONTROL,
      );
    } else {
      applyLoginPrivateCacheHeaders(headers);
    }
    return NextResponse.json(res, { headers });
  } catch (err) {
    console.error("[api/document/ocr]", err);
    return NextResponse.json(
      { error: "warehouse query failed" },
      { status: 500, headers: { "cache-control": NO_STORE_CACHE_CONTROL } },
    );
  }
}
