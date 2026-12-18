import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { USER_SESSION_COOKIE_NAME } from "../user-session";

const auth = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  createSessionCookie: vi.fn(),
  verifySessionCookie: vi.fn(),
  revokeRefreshTokens: vi.fn(),
  deleteUser: vi.fn(),
}));

const reactCaches = vi.hoisted(() => {
  const stores: Array<Map<string, unknown>> = [];
  return {
    stores,
    reset() {
      for (const store of stores) store.clear();
    },
  };
});

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    cache<T extends (...args: never[]) => unknown>(fn: T): T {
      const store = new Map<string, unknown>();
      reactCaches.stores.push(store);
      return ((...args: never[]) => {
        const key = JSON.stringify(args);
        if (!store.has(key)) store.set(key, fn(...args));
        return store.get(key);
      }) as T;
    },
  };
});

vi.mock("firebase-admin/app", () => ({
  getApps: () => [{ name: "[DEFAULT]" }],
  initializeApp: vi.fn(),
  applicationDefault: vi.fn(() => ({})),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: () => auth,
}));

const warehouse = vi.hoisted(() => ({
  fetchDocument: vi.fn(),
  fetchDocumentOcrPage: vi.fn(),
}));

vi.mock("@/lib/warehouse", () => warehouse);

import { GET as getDocument } from "@/app/api/document/[id]/route";
import { GET as getDocumentOcr } from "@/app/api/document/[id]/ocr/route";
import { readLoginDocumentAccess } from "../login-access";
import {
  middleware,
  resetCostRateLimitBucketsForTests,
} from "../../middleware";
import { resetFirebaseAuthForTests } from "../user-session";

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function mockMiddlewareRequest(url: string, cookie?: string) {
  const nextUrl = new URL(url) as URL & { clone: () => URL };
  nextUrl.clone = () => {
    const copy = new URL(nextUrl.toString()) as URL & { clone: () => URL };
    copy.clone = nextUrl.clone;
    return copy;
  };
  const cookies: Record<string, string> = cookie
    ? { [USER_SESSION_COOKIE_NAME]: cookie }
    : {};
  return {
    url,
    method: "GET",
    nextUrl,
    headers: new Headers({ "user-agent": BROWSER_UA }),
    cookies: {
      get: (name?: { name?: string } | string) => {
        const key = typeof name === "string" ? name : name?.name;
        if (!key) return undefined;
        const value = cookies[key];
        return value ? { name: key, value } : undefined;
      },
    },
  } as never;
}

beforeEach(() => {
  vi.stubEnv("JFK_FIREBASE_PROJECT_ID", "jfk-vault");
  vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
  resetFirebaseAuthForTests();
  reactCaches.reset();
  auth.verifySessionCookie.mockReset();
  auth.verifySessionCookie.mockResolvedValue({
    uid: "user-1",
    email: "a@example.com",
    email_verified: true,
  });
  warehouse.fetchDocument.mockReset();
  warehouse.fetchDocumentOcrPage.mockReset();
  warehouse.fetchDocument.mockResolvedValue({
    document: { id: "wc-report-1964", ocrExcerpt: "x", ocrPages: [] },
    mentions: [],
    relatedTopics: [],
    relatedEntities: [],
    relatedDocuments: [],
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetCostRateLimitBucketsForTests();
  resetFirebaseAuthForTests();
  reactCaches.reset();
});

describe("one Firebase revocation check per request", () => {
  it("wraps readUserSession in React cache()", () => {
    const src = readFileSync(
      path.join(process.cwd(), "lib/user-session.ts"),
      "utf8",
    );
    expect(src).toContain('import { cache } from "react"');
    expect(src).toContain("export const readUserSession = cache(readUserSessionUncached)");
  });

  it("dedupes generateMetadata + page reads of the same cookie", async () => {
    const headers = new Headers({
      cookie: `${USER_SESSION_COOKIE_NAME}=good-session`,
    });
    const [first, second] = await Promise.all([
      readLoginDocumentAccess(headers),
      readLoginDocumentAccess(headers),
    ]);
    expect(first).toBe("full");
    expect(second).toBe("full");
    expect(auth.verifySessionCookie).toHaveBeenCalledTimes(1);
    expect(auth.verifySessionCookie).toHaveBeenCalledWith("good-session", true);
  });

  it("skips middleware verification on document and API paths; handlers still check", async () => {
    await middleware(
      mockMiddlewareRequest(
        "https://jfk.local/document/wc-report-1964",
        "good-session",
      ),
    );
    await middleware(
      mockMiddlewareRequest(
        "https://jfk.local/api/document/wc-report-1964",
        "good-session",
      ),
    );
    await middleware(
      mockMiddlewareRequest(
        "https://jfk.local/api/document/wc-report-1964/ocr",
        "good-session",
      ),
    );
    expect(auth.verifySessionCookie).not.toHaveBeenCalled();

    const documentRes = await getDocument(
      new NextRequest("https://jfk.local/api/document/wc-report-1964", {
        headers: { cookie: `${USER_SESSION_COOKIE_NAME}=good-session` },
      }),
      { params: Promise.resolve({ id: "wc-report-1964" }) },
    );
    expect(documentRes.status).toBe(200);
    expect(auth.verifySessionCookie).toHaveBeenCalledTimes(1);

    warehouse.fetchDocumentOcrPage.mockResolvedValue({
      documentId: "wc-report-1964",
      page: { pageLabel: "p. 1", text: "full OCR", chunkOrder: 0 },
      chunkCount: 1,
    });
    auth.verifySessionCookie.mockClear();
    reactCaches.reset();
    const ocrRes = await getDocumentOcr(
      new NextRequest("https://jfk.local/api/document/wc-report-1964/ocr", {
        headers: { cookie: `${USER_SESSION_COOKIE_NAME}=good-session` },
      }),
      { params: Promise.resolve({ id: "wc-report-1964" }) },
    );
    expect(ocrRes.status).toBe(200);
    expect(auth.verifySessionCookie).toHaveBeenCalledTimes(1);
  });
});
