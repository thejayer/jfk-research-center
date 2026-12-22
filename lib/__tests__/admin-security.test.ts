import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const warehouse = vi.hoisted(() => ({
  fetchCorrections: vi.fn(),
  updateCorrectionStatus: vi.fn(),
  fetchOcrProgress: vi.fn(),
  fetchRedactionQueue: vi.fn(),
  fetchRedactionDoc: vi.fn(),
  applyRedactionAction: vi.fn(),
}));

vi.mock("@/lib/warehouse", () => warehouse);

import {
  POST as postLogin,
  DELETE as deleteLogin,
} from "@/app/api/admin/login/route";
import { resetAdminLoginRateLimitForTests } from "@/lib/admin-session-guard";
import { GET as getCorrections } from "@/app/api/admin/corrections/route";
import { POST as postCorrectionStatus } from "@/app/api/admin/corrections/[id]/route";
import { GET as getOcrProgress } from "@/app/api/admin/ocr-progress/route";
import { GET as getRedactions } from "@/app/api/admin/redactions/route";
import {
  GET as getRedactionDoc,
  POST as postRedactionDoc,
} from "@/app/api/admin/redactions/[document_id]/route";
import { GET as getRedactionImage } from "@/app/api/admin/redactions/[document_id]/image/[page]/route";
import { issueSessionCookie, SESSION_COOKIE_NAME } from "@/lib/admin-auth";

const SECRET = "0123456789abcdef0123456789abcdef";

function sameOriginHeaders(extra: Record<string, string> = {}) {
  return {
    "sec-fetch-site": "same-origin",
    "content-type": "application/json",
    ...extra,
  };
}

describe("admin API defense-in-depth security", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_SESSION_SECRET", SECRET);
    vi.stubEnv("ADMIN_TOKEN", "correct-token");
    resetAdminLoginRateLimitForTests();
    warehouse.fetchCorrections.mockResolvedValue({ items: [], counts: {} });
    warehouse.fetchRedactionQueue.mockResolvedValue({ items: [] });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("rejects cross-site CSRF on admin login/logout", async () => {
    const postRes = await postLogin(
      new NextRequest("https://researchjfk.ai/api/admin/login", {
        method: "POST",
        headers: { "sec-fetch-site": "cross-site", "content-type": "application/json" },
        body: JSON.stringify({ token: "correct-token" }),
      }),
    );
    expect(postRes.status).toBe(403);
    expect(postRes.headers.get("cache-control")).toBe("private, no-store");

    const delRes = await deleteLogin(
      new NextRequest("https://researchjfk.ai/api/admin/login", {
        method: "DELETE",
        headers: { "sec-fetch-site": "cross-site" },
      }),
    );
    expect(delRes.status).toBe(403);
  });

  it("returns 400 on null JSON body and throttles repeated admin login attempts", async () => {
    const nullRes = await postLogin(
      new NextRequest("https://researchjfk.ai/api/admin/login", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: "null",
      }),
    );
    expect(nullRes.status).toBe(400);

    for (let i = 0; i < 9; i++) {
      const r = await postLogin(
        new NextRequest("https://researchjfk.ai/api/admin/login", {
          method: "POST",
          headers: sameOriginHeaders(),
          body: JSON.stringify({ token: "wrong-token" }),
        }),
      );
      expect(r.status).toBe(401);
    }
    const throttled = await postLogin(
      new NextRequest("https://researchjfk.ai/api/admin/login", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: JSON.stringify({ token: "correct-token" }),
      }),
    );
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get("cache-control")).toBe("private, no-store");
    expect(throttled.headers.get("retry-after")).toBeTruthy();
  });

  it("requires valid session inside every protected /api/admin handler", async () => {
    const r1 = await getCorrections(
      new NextRequest("https://researchjfk.ai/api/admin/corrections"),
    );
    const r2 = await postCorrectionStatus(
      new NextRequest("https://researchjfk.ai/api/admin/corrections/12345678", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: JSON.stringify({ status: "resolved" }),
      }),
      { params: Promise.resolve({ id: "12345678" }) },
    );
    const r3 = await getOcrProgress(
      new NextRequest("https://researchjfk.ai/api/admin/ocr-progress"),
    );
    const r4 = await getRedactions(
      new NextRequest("https://researchjfk.ai/api/admin/redactions"),
    );
    const r5 = await getRedactionDoc(
      new NextRequest("https://researchjfk.ai/api/admin/redactions/doc-1"),
      { params: Promise.resolve({ document_id: "doc-1" }) },
    );
    const r6 = await postRedactionDoc(
      new NextRequest("https://researchjfk.ai/api/admin/redactions/doc-1", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: JSON.stringify({ type: "confirm_all" }),
      }),
      { params: Promise.resolve({ document_id: "doc-1" }) },
    );
    const r7 = await getRedactionImage(
      new NextRequest("https://researchjfk.ai/api/admin/redactions/doc-1/image/1"),
      { params: Promise.resolve({ document_id: "doc-1", page: "1" }) },
    );
    for (const r of [r1, r2, r3, r4, r5, r6, r7]) {
      expect(r.status).toBe(401);
      expect(r.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  it("handles NaN limit and non-integer image page safely when authenticated", async () => {
    const cookie = await issueSessionCookie();
    const authHeaders = {
      cookie: `${SESSION_COOKIE_NAME}=${cookie.value}`,
    };

    const corr = await getCorrections(
      new NextRequest("https://researchjfk.ai/api/admin/corrections?limit=abc", {
        headers: authHeaders,
      }),
    );
    expect(corr.status).toBe(200);
    expect(corr.headers.get("cache-control")).toBe("private, no-store");
    expect(warehouse.fetchCorrections).toHaveBeenCalledWith({
      status: undefined,
      limit: 200,
    });

    const red = await getRedactions(
      new NextRequest("https://researchjfk.ai/api/admin/redactions?limit=abc", {
        headers: authHeaders,
      }),
    );
    expect(red.status).toBe(200);
    expect(warehouse.fetchRedactionQueue).toHaveBeenCalledWith(100);

    const img = await getRedactionImage(
      new NextRequest("https://researchjfk.ai/api/admin/redactions/doc-1/image/1.5", {
        headers: authHeaders,
      }),
      { params: Promise.resolve({ document_id: "doc-1", page: "1.5" }) },
    );
    expect(img.status).toBe(400);
    expect(img.headers.get("cache-control")).toBe("private, no-store");
  });
});
