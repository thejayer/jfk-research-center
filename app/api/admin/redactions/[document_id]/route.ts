import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_REVIEWER_ID } from "@/lib/admin-auth";
import {
  ADMIN_NO_STORE_HEADERS,
  requireAdminApiSession,
} from "@/lib/admin-session-guard";
import {
  applyRedactionAction,
  fetchRedactionDoc,
} from "@/lib/warehouse";
import type { RedactionAction, RedactionActionType } from "@/lib/api-types";

export const dynamic = "force-dynamic";

const ALLOWED_ACTIONS = new Set<RedactionActionType>([
  "confirm",
  "reject",
  "needs_split",
  "confirm_all",
]);

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ document_id: string }> },
) {
  const denied = await requireAdminApiSession(req);
  if (denied) return denied;

  const { document_id } = await params;
  try {
    const doc = await fetchRedactionDoc(document_id);
    if (!doc) {
      return NextResponse.json(
        { error: "not found" },
        { status: 404, headers: ADMIN_NO_STORE_HEADERS },
      );
    }
    return NextResponse.json(doc, { headers: ADMIN_NO_STORE_HEADERS });
  } catch (err) {
    console.error("[api/admin/redactions/:doc] fetch failed", err);
    return NextResponse.json(
      { error: "failed to load document" },
      { status: 500, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ document_id: string }> },
) {
  const denied = await requireAdminApiSession(req, { requireCsrf: true });
  if (denied) return denied;

  const { document_id } = await params;
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "invalid JSON" },
      { status: 400, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json(
      { error: "invalid JSON" },
      { status: 400, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
  const body = rawBody as Record<string, unknown>;

  const type = body.type as RedactionActionType | undefined;
  if (!type || !ALLOWED_ACTIONS.has(type)) {
    return NextResponse.json(
      { error: "invalid action type" },
      { status: 400, headers: ADMIN_NO_STORE_HEADERS },
    );
  }

  const ids = Array.isArray(body.redactionIds)
    ? body.redactionIds.filter((x): x is string => typeof x === "string")
    : [];
  if (type !== "confirm_all" && ids.length === 0) {
    return NextResponse.json(
      { error: "redactionIds required" },
      { status: 400, headers: ADMIN_NO_STORE_HEADERS },
    );
  }

  const notes =
    typeof body.notes === "string" && body.notes.trim()
      ? body.notes.trim().slice(0, 1000)
      : undefined;

  const action: RedactionAction = {
    type,
    redactionIds: ids,
    notes,
  };

  try {
    const result = await applyRedactionAction(
      document_id,
      action,
      ADMIN_REVIEWER_ID,
    );
    const doc = await fetchRedactionDoc(document_id);
    return NextResponse.json(
      { ...result, doc },
      { headers: ADMIN_NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error("[api/admin/redactions/:doc] action failed", err);
    return NextResponse.json(
      { error: "action failed" },
      { status: 500, headers: ADMIN_NO_STORE_HEADERS },
    );
  }
}
