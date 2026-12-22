import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { isTrustedMutationRequest } from "@/lib/auth-csrf";
import { checkCorrectionsRateLimit } from "@/lib/corrections-rate-limit";
import { NO_STORE_CACHE_CONTROL } from "@/lib/html-cache-control";
import { insertCorrection } from "@/lib/warehouse";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "cache-control": NO_STORE_CACHE_CONTROL } as const;
const MAX_BODY_BYTES = 16 * 1024;
const MAX_USER_AGENT = 512;

const ALLOWED_SURFACES = new Set([
  "entity_bio",
  "entity_timeline",
  "entity_facts",
  "topic_summary",
  "topic_article",
  "open_questions_thread",
  "established_fact",
  "evidence_item",
  "timeline_event",
  "document_metadata",
  "ai_summary",
  "other",
]);

const MAX_TEXT = 2000;
const MAX_EMAIL = 200;

function trimTo(s: unknown, max: number): string {
  if (typeof s !== "string") return "";
  return s.trim().slice(0, max);
}

function isValidEmail(s: string): boolean {
  if (s === "") return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

async function readBoundedBodyText(
  stream: ReadableStream<Uint8Array> | null,
  maxBytes: number,
): Promise<string | null> {
  if (!stream) return "";
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(combined);
}

export async function POST(req: NextRequest) {
  if (!isTrustedMutationRequest(req)) {
    return NextResponse.json(
      { error: "forbidden" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }
  const throttled = checkCorrectionsRateLimit(req);
  if (throttled) return throttled;

  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const parsedLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "payload too large" },
        { status: 413, headers: NO_STORE_HEADERS },
      );
    }
  }

  let rawText: string;
  try {
    const bounded = await readBoundedBodyText(req.body, MAX_BODY_BYTES);
    if (bounded === null) {
      return NextResponse.json(
        { error: "payload too large" },
        { status: 413, headers: NO_STORE_HEADERS },
      );
    }
    rawText = bounded;
  } catch {
    return NextResponse.json(
      { error: "invalid body" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: "invalid JSON" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json(
      { error: "invalid JSON" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }
  const body = rawBody as Record<string, unknown>;

  // Honeypot — legitimate users never see this field, so any value =
  // bot. Return 200 to keep crawlers from learning the discriminator.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  }

  const surface = trimTo(body.surface, 64) || "other";
  if (!ALLOWED_SURFACES.has(surface)) {
    return NextResponse.json(
      { error: "unknown surface" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const targetId = trimTo(body.targetId, 200);
  const issue = trimTo(body.issue, MAX_TEXT);
  const suggestedFix = trimTo(body.suggestedFix, MAX_TEXT);
  const submitterEmail = trimTo(body.submitterEmail, MAX_EMAIL);

  if (!issue) {
    return NextResponse.json(
      { error: "issue is required" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }
  if (!isValidEmail(submitterEmail)) {
    return NextResponse.json(
      { error: "invalid email" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const userAgent = trimTo(req.headers.get("user-agent"), MAX_USER_AGENT);

  try {
    await insertCorrection({
      submissionId: randomUUID(),
      surface,
      targetId,
      issue,
      suggestedFix,
      submitterEmail,
      userAgent,
    });
  } catch (err) {
    console.error("[api/corrections] insert failed", err);
    return NextResponse.json(
      { error: "submission failed; please try again later" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
