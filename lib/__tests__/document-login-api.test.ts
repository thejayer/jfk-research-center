import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { LOGIN_PRIVATE_CACHE_CONTROL } from "../login-gate";
import { NO_STORE_CACHE_CONTROL } from "../html-cache-control";
import { resetFirebaseAuthForTests, USER_SESSION_COOKIE_NAME } from "../user-session";

const DOCUMENT_PUBLIC_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=3600";
const OCR_PUBLIC_CACHE_CONTROL =
  "public, s-maxage=300, stale-while-revalidate=1800";

const warehouse = vi.hoisted(() => ({
  fetchDocument: vi.fn(),
  fetchDocumentOcrPage: vi.fn(),
}));

const auth = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  createSessionCookie: vi.fn(),
  verifySessionCookie: vi.fn(),
  revokeRefreshTokens: vi.fn(),
}));

vi.mock("@/lib/warehouse", () => warehouse);

vi.mock("firebase-admin/app", () => ({
  getApps: () => [{ name: "[DEFAULT]" }],
  initializeApp: vi.fn(),
  applicationDefault: vi.fn(() => ({})),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: () => auth,
}));

import { GET as getDocument } from "@/app/api/document/[id]/route";
import { GET as getDocumentOcr } from "@/app/api/document/[id]/ocr/route";

const fullPayload = {
  document: {
    id: "wc-report-1964",
    naid: "wc-report-1964",
    title: "Flight log",
    href: "/document/wc-report-1964",
    tags: [],
    hasOcr: true,
    ocrExcerpt: "A reasonably short public excerpt.",
    ocrPages: [{ pageLabel: "1", text: "full OCR page", chunkOrder: 0 }],
    ocrNextChunkOrder: 2,
    thumbnailUrl: "https://example.test/thumb.png",
    description: "Metadata description",
  },
  mentions: [
    {
      id: "m1",
      documentId: "wc-report-1964",
      documentTitle: "Flight log",
      documentHref: "/document/wc-report-1964",
      excerpt: "full mention excerpt",
      matchedTerms: ["flight"],
      confidence: "low" as const,
      source: "ocr" as const,
    },
  ],
  relatedTopics: [],
  relatedEntities: [],
  relatedDocuments: [],
};

function documentRequest(cookie?: string, extra?: HeadersInit) {
  const headers = new Headers(extra);
  if (cookie) headers.set("cookie", `${USER_SESSION_COOKIE_NAME}=${cookie}`);
  return new NextRequest("https://jfk.local/api/document/wc-report-1964", {
    headers,
  });
}

beforeEach(() => {
  vi.stubEnv("JFK_FIREBASE_PROJECT_ID", "jfk-vault");
  resetFirebaseAuthForTests();
  warehouse.fetchDocument.mockReset();
  warehouse.fetchDocumentOcrPage.mockReset();
  warehouse.fetchDocument.mockResolvedValue(fullPayload);
  warehouse.fetchDocumentOcrPage.mockResolvedValue({
    documentId: "wc-report-1964",
    page: { pageLabel: "p. 1", text: "full OCR page", chunkOrder: 0 },
    chunkCount: 1,
    firstChunkOrder: 0,
    lastChunkOrder: 0,
  });
  auth.verifySessionCookie.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetFirebaseAuthForTests();
});

describe("GET /api/document/[id] login preview", () => {
  it("keeps today's public full payload when the flag is off", async () => {
    const res = await getDocument(documentRequest(), {
      params: Promise.resolve({ id: "wc-report-1964" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(DOCUMENT_PUBLIC_CACHE_CONTROL);
    const body = await res.json();
    expect(body.document.ocrPages).toHaveLength(1);
    expect(body.mentions).toHaveLength(1);
  });

  it("returns a private preview when the flag is on and the session is missing", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    const res = await getDocument(documentRequest(), {
      params: Promise.resolve({ id: "wc-report-1964" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(LOGIN_PRIVATE_CACHE_CONTROL);
    expect(res.headers.get("vary")).toMatch(/Cookie/i);
    const body = await res.json();
    expect(body.document.ocrPages).toBeUndefined();
    expect(body.document.thumbnailUrl).toBeNull();
    expect(body.mentions).toEqual([]);
    expect(body.document.title).toBe("Flight log");
    expect(body.document.ocrExcerpt).toBe("A reasonably short public excerpt.");
    expect(body.document.ocrNextChunkOrder).toBeNull();
  });

  it("still honors ?chunk= when the flag is off", async () => {
    const res = await getDocument(
      new NextRequest("https://jfk.local/api/document/wc-report-1964?chunk=9"),
      { params: Promise.resolve({ id: "wc-report-1964" }) },
    );
    expect(res.status).toBe(200);
    expect(warehouse.fetchDocument).toHaveBeenCalledWith("wc-report-1964", {
      chunkOrder: 9,
    });
  });

  it("ignores ?chunk= on the preview path so OCR cannot be walked", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    const headers = new Headers();
    const res = await getDocument(
      new NextRequest("https://jfk.local/api/document/wc-report-1964?chunk=9", {
        headers,
      }),
      { params: Promise.resolve({ id: "wc-report-1964" }) },
    );
    expect(res.status).toBe(200);
    expect(warehouse.fetchDocument).toHaveBeenCalledWith("wc-report-1964", {
      chunkOrder: null,
    });
  });

  it("returns private full content when the session cookie verifies", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
    });
    const res = await getDocument(documentRequest("good-session"), {
      params: Promise.resolve({ id: "wc-report-1964" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(LOGIN_PRIVATE_CACHE_CONTROL);
    const body = await res.json();
    expect(body.document.ocrPages).toHaveLength(1);
    expect(body.mentions).toHaveLength(1);
    expect(auth.verifySessionCookie).toHaveBeenCalledWith("good-session", true);
  });

  it("keeps the preview when a logged-out client forges the old access header", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    const res = await getDocument(
      documentRequest(undefined, {
        "x-jfk-login-access": "full",
        "x-jfk-login-access-token": "forged",
      }),
      { params: Promise.resolve({ id: "wc-report-1964" }) },
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.document.ocrPages).toBeUndefined();
    expect(body.mentions).toEqual([]);
  });
});

describe("GET /api/document/[id]/ocr login gate", () => {
  it("stays public when the flag is off", async () => {
    const res = await getDocumentOcr(
      new NextRequest("https://jfk.local/api/document/wc-report-1964/ocr?chunk=1"),
      { params: Promise.resolve({ id: "wc-report-1964" }) },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(OCR_PUBLIC_CACHE_CONTROL);
    await expect(res.json()).resolves.toMatchObject({
      documentId: "wc-report-1964",
      page: { text: "full OCR page" },
    });
  });

  it("returns 401 no-store when the login flag is on and the session is missing", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    const res = await getDocumentOcr(
      new NextRequest("https://jfk.local/api/document/wc-report-1964/ocr"),
      { params: Promise.resolve({ id: "wc-report-1964" }) },
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    await expect(res.json()).resolves.toMatchObject({
      error: "authentication required",
    });
    expect(warehouse.fetchDocumentOcrPage).not.toHaveBeenCalled();
  });

  it("returns 200 OCR when the session cookie verifies", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
    });
    const res = await getDocumentOcr(
      new NextRequest("https://jfk.local/api/document/wc-report-1964/ocr", {
        headers: { cookie: `${USER_SESSION_COOKIE_NAME}=good-session` },
      }),
      { params: Promise.resolve({ id: "wc-report-1964" }) },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(LOGIN_PRIVATE_CACHE_CONTROL);
    const body = await res.json();
    expect(body.page.text).toBe("full OCR page");
  });

  it("returns 401 when a logged-out client forges the old access header", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    const res = await getDocumentOcr(
      new NextRequest("https://jfk.local/api/document/wc-report-1964/ocr", {
        headers: {
          "x-jfk-login-access": "full",
          "x-jfk-login-access-token": "forged",
        },
      }),
      { params: Promise.resolve({ id: "wc-report-1964" }) },
    );
    expect(res.status).toBe(401);
  });
});
