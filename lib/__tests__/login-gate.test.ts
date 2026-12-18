import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import type { DocumentResponse } from "../api-types";
import { NO_STORE_CACHE_CONTROL } from "../html-cache-control";
import {
  classifyLoginGatePath,
  documentChunkForPreview,
  DOCUMENT_PREVIEW_EXCERPT_MAX_CHARS,
  isAuthExemptPath,
  isAuthUiPassthroughMethod,
  isAuthUiPath,
  isDocumentEmailsApiPath,
  isKeyedPublicApiPath,
  LOGIN_PRIVATE_CACHE_CONTROL,
  LOGIN_UNAUTHORIZED_BODY,
  loginNextFromRequest,
  loginPathNeedsUserSession,
  loginRedirectResponse,
  loginUnauthorizedResponse,
  redirectToAuthUi,
  toDocumentPreview,
} from "../login-gate";

function request(url: string): NextRequest {
  return new NextRequest(url);
}

const sampleDocument = (): DocumentResponse => ({
  document: {
    id: "wc-report-1964",
    naid: "wc-report-1964",
    title: "Sample record",
    href: "/document/wc-report-1964",
    tags: [],
    hasOcr: true,
    ocrExcerpt: `${"word ".repeat(120)}end`,
    ocrPages: [{ pageLabel: "1", text: "full page text", chunkOrder: 0 }],
    ocrFirstChunkOrder: 0,
    ocrLastChunkOrder: 12,
    ocrPrevChunkOrder: 3,
    ocrNextChunkOrder: 5,
    ocrLastPageLabel: "13",
    thumbnailUrl: "https://example.test/page.png",
    description: "Catalog description",
    sourceUrl: "https://www.justice.gov/example.pdf",
  },
  mentions: [
    {
      id: "m1",
      documentId: "wc-report-1964",
      documentTitle: "Sample record",
      documentHref: "/document/wc-report-1964",
      excerpt: "secret passage from OCR",
      matchedTerms: ["secret"],
      confidence: "low",
      source: "ocr",
    },
  ],
  relatedTopics: [{ slug: "warren-commission", title: "Warren Commission", summary: "", documentCount: 1, href: "/topic/warren-commission" }],
  relatedEntities: [
    {
      slug: "doj",
      name: "DOJ",
      type: "org",
      summary: "",
      href: "/entity/doj",
    },
  ],
  relatedDocuments: [],
});

describe("login gate path classification", () => {
  it("keeps home, SEO, entity/topic/timeline, robots, and sitemap public", () => {
    for (const path of [
      "/",
      "/about",
      "/about/methodology",
      "/about/methodology",
      "/releases",
      "/bibliography",
      "/corrections",
      "/entity/oswald",
      "/entities",
      "/topic/warren-commission",
      "/topics",
      "/timeline",
      "/established-facts",
      "/open-questions",
      "/research-paths",
      "/evidence",
      "/robots.txt",
      "/sitemap.xml",
      "/api/entity/oswald",
      "/api/topic/warren-commission",
      "/api/home",
    ]) {
      expect(classifyLoginGatePath(path)).toBe("public");
    }
  });

  it("never gates auth pages or /api/auth/*", () => {
    for (const path of [
      "/login",
      "/login/",
      "/login/ui",
      "/login/ui/",
      "/login/ui/x",
      "/signup",
      "/signup/ui",
      "/login/complete",
      "/login/complete/ui",
      "/api/auth/me",
      "/api/auth/session",
      "/api/auth/nested/x",
    ]) {
      expect(classifyLoginGatePath(path)).toBe("auth");
      expect(isAuthExemptPath(path)).toBe(true);
    }
  });

  it("leaves keyed /api/v1/* on key auth", () => {
    expect(classifyLoginGatePath("/api/v1/openapi.json")).toBe("v1");
    expect(classifyLoginGatePath("/api/v1/search/semantic")).toBe("v1");
    expect(classifyLoginGatePath("/api/v1/documents")).toBe("v1");
    expect(isKeyedPublicApiPath("/api/v1/documents")).toBe(true);
    expect(isKeyedPublicApiPath("/api/search")).toBe(false);
  });

  it("classifies the soft-gate search/compare/graph and document split", () => {
    expect(classifyLoginGatePath("/search")).toBe("html-gated");
    expect(classifyLoginGatePath("/search/")).toBe("html-gated");
    expect(classifyLoginGatePath("/compare")).toBe("html-gated");
    expect(classifyLoginGatePath("/graph")).toBe("html-gated");
    expect(classifyLoginGatePath("/api/search")).toBe("api-gated");
    expect(classifyLoginGatePath("/api/compare")).toBe("api-gated");
    expect(classifyLoginGatePath("/api/graph")).toBe("api-gated");
    expect(classifyLoginGatePath("/document/wc-report-1964")).toBe("document-html");
    expect(classifyLoginGatePath("/api/document/wc-report-1964")).toBe(
      "document-api",
    );
    expect(classifyLoginGatePath("/api/document/wc-report-1964/emails")).toBe(
      "document-emails",
    );
    expect(isDocumentEmailsApiPath("/api/document/wc-report-1964/emails/")).toBe(
      true,
    );
    expect(classifyLoginGatePath("/admin")).toBe("admin");
    expect(classifyLoginGatePath("/api/admin/login")).toBe("admin");
  });

  it("does not treat /api/searching or /documents as gated", () => {
    expect(classifyLoginGatePath("/api/searching")).toBe("public");
    expect(classifyLoginGatePath("/documents")).toBe("public");
    expect(classifyLoginGatePath("/login-help")).toBe("public");
  });

  it("requires a middleware session only where it 302s or 401s", () => {
    expect(loginPathNeedsUserSession("html-gated")).toBe(true);
    expect(loginPathNeedsUserSession("api-gated")).toBe(true);
    expect(loginPathNeedsUserSession("document-html")).toBe(false);
    expect(loginPathNeedsUserSession("document-api")).toBe(false);
    expect(loginPathNeedsUserSession("document-emails")).toBe(false);
    expect(loginPathNeedsUserSession("public")).toBe(false);
    expect(loginPathNeedsUserSession("v1")).toBe(false);
    expect(loginPathNeedsUserSession("auth")).toBe(false);
    expect(loginPathNeedsUserSession("admin")).toBe(false);
  });
});

describe("auth UI path matching", () => {
  it("covers the six UI pages, nested paths, and trailing slashes", () => {
    for (const path of [
      "/login/ui",
      "/login/ui/",
      "/login/ui/x",
      "/signup/ui",
      "/signup/ui/",
      "/signup/ui/nested",
      "/login/complete/ui",
      "/login/complete/ui/",
      "/login/complete/ui/x",
      "/account/ui",
      "/account/ui/",
      "/account/ui/x",
      "/privacy/ui",
      "/privacy/ui/",
      "/privacy/ui/nested",
      "/terms/ui",
      "/terms/ui/",
      "/terms/ui/x",
    ]) {
      expect(isAuthUiPath(path)).toBe(true);
    }
    expect(isAuthUiPath("/login")).toBe(false);
    expect(isAuthUiPath("/about")).toBe(false);
    expect(isAuthUiPath("/login/complete")).toBe(false);
    expect(isAuthUiPath("/account")).toBe(false);
    expect(isAuthUiPath("/privacy")).toBe(false);
    expect(isAuthUiPath("/terms")).toBe(false);
    expect(isAuthUiPassthroughMethod("GET")).toBe(true);
    expect(isAuthUiPassthroughMethod("HEAD")).toBe(true);
    expect(isAuthUiPassthroughMethod("OPTIONS")).toBe(false);
    expect(isAuthUiPassthroughMethod("POST")).toBe(false);
  });
});

describe("login redirect sanitization", () => {
  it("builds a same-origin 302 with no-store and a sanitized next", () => {
    const res = loginRedirectResponse(
      request("https://jfk.local/search?q=warren"),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    expect(res.headers.get("vary")).toBe("Cookie");
    const location = res.headers.get("location") ?? "";
    expect(location).toBe(
      "https://researchjfk.ai/login?next=%2Fsearch%3Fq%3Dwarren",
    );
    expect(location).not.toMatch(/[\r\n]/);
  });

  it("falls back when the current path is an auth page", () => {
    expect(
      loginNextFromRequest(request("https://jfk.local/login/ui")),
    ).toBe("/");
    expect(
      loginNextFromRequest(request("https://jfk.local/api/auth/me")),
    ).toBe("/");
  });

  it("rejects open-redirect payloads as next", () => {
    expect(
      loginNextFromRequest(request("https://jfk.local///evil.com")),
    ).toBe("/");
    const encoded = loginRedirectResponse(
      request("https://jfk.local/search?q=%0d%0aLocation:%20https://evil.com"),
    );
    const location = encoded.headers.get("location") ?? "";
    expect(location.startsWith("https://researchjfk.ai/login?next=")).toBe(
      true,
    );
    expect(location).not.toMatch(/[\r\n]/);
    expect(location).not.toContain("https://evil.com");
  });

  it("pins /login → /login/ui 307 to authPublicOrigin, not the request Host", () => {
    const res = redirectToAuthUi(
      new NextRequest("http://localhost:4401/login?next=/search", {
        headers: {
          host: "evil.example",
          "x-forwarded-host": "evil.example",
          "x-forwarded-proto": "http",
        },
      }),
      "/login/ui",
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    expect(res.headers.get("location")).toBe(
      "https://researchjfk.ai/login/ui?next=/search",
    );
  });

  it("pins Location to the public origin, not Host or X-Forwarded-Proto", () => {
    const res = loginRedirectResponse(
      new NextRequest("http://evil.example/search?q=oswald", {
        headers: {
          host: "evil.example",
          "x-forwarded-proto": "http",
          "x-forwarded-host": "evil.example",
        },
      }),
    );
    expect(res.headers.get("location")).toBe(
      "https://researchjfk.ai/login?next=%2Fsearch%3Fq%3Doswald",
    );
  });

  it("caps next at 512 characters", () => {
    const long = `/search?q=${"a".repeat(600)}`;
    const res = loginRedirectResponse(
      request(`https://jfk.local${long}`),
    );
    expect(res.headers.get("location")).toBe(
      "https://researchjfk.ai/login?next=%2F",
    );
  });
});

describe("login unauthorized JSON", () => {
  it("returns 401 no-store", () => {
    const res = loginUnauthorizedResponse();
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    expect(res.headers.get("vary")).toBe("Cookie");
  });
});

describe("document preview strip", () => {
  it("keeps metadata and a bounded excerpt, and drops OCR pages and mentions", () => {
    const original = sampleDocument();
    const preview = toDocumentPreview(original);
    expect(preview.document.title).toBe("Sample record");
    expect(preview.document.description).toBe("Catalog description");
    expect(preview.document.sourceUrl).toBe(
      "https://www.justice.gov/example.pdf",
    );
    expect(preview.document.ocrPages).toBeUndefined();
    expect(preview.document.thumbnailUrl).toBeNull();
    expect(preview.document.ocrNextChunkOrder).toBeNull();
    expect(preview.document.ocrPrevChunkOrder).toBeNull();
    expect(preview.document.ocrFirstChunkOrder).toBeNull();
    expect(preview.document.ocrLastChunkOrder).toBeNull();
    expect(preview.document.ocrLastPageLabel).toBeNull();
    expect(preview.mentions).toEqual([]);
    expect(documentChunkForPreview("preview", 7)).toBeNull();
    expect(documentChunkForPreview("full", 7)).toBe(7);
    expect(documentChunkForPreview("off", 7)).toBe(7);
    expect(preview.document.ocrExcerpt?.length).toBeLessThanOrEqual(
      DOCUMENT_PREVIEW_EXCERPT_MAX_CHARS + 1,
    );
    expect(preview.document.ocrExcerpt).toMatch(/…$/);
    expect(original.document.ocrPages).toHaveLength(1);
    expect(original.mentions).toHaveLength(1);
    expect(LOGIN_PRIVATE_CACHE_CONTROL).toBe("private, no-store");
    expect(LOGIN_UNAUTHORIZED_BODY.status).toBe("unauthenticated");
  });

  it("does not split a UTF-16 surrogate pair at the excerpt bound", () => {
    const original = sampleDocument();
    const prefix = "a".repeat(DOCUMENT_PREVIEW_EXCERPT_MAX_CHARS - 1);
    original.document.ocrExcerpt = `${prefix}😀tail`;
    const preview = toDocumentPreview(original);
    expect(preview.document.ocrExcerpt).not.toMatch(/[\uD800-\uDBFF]$/);
    expect(preview.document.ocrExcerpt).toContain("😀");
    expect(preview.document.ocrExcerpt).toMatch(/…$/);
  });
});
