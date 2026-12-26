import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as getDocsHtml } from "@/app/api/docs/route";
import { GET as getOpenApi } from "@/app/api/v1/openapi.json/route";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import { readCostRateLimitRule } from "@/lib/cost-controls";
import { publicApiEndpointPolicies } from "@/lib/public-api-access";
import {
  DOCUMENT_TYPE_BUCKETS,
  PUBLIC_API_DOCS,
  PUBLIC_API_STATUS_CODES,
  buildCurlExample,
} from "@/lib/public-api-docs";
import { DOCUMENT_TYPE_LABELS } from "@/lib/search-document-types";

describe("public API docs parity", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("matches publicApiEndpointPolicies 1:1", () => {
    const policyPaths = publicApiEndpointPolicies.map((p) => p.path).sort();
    const docPaths = PUBLIC_API_DOCS.map((d) => d.path).sort();
    expect(docPaths).toEqual(policyPaths);

    for (const doc of PUBLIC_API_DOCS) {
      const policy = publicApiEndpointPolicies.find((p) => p.path === doc.path);
      expect(policy).toBeDefined();
      expect(doc.policy).toEqual(policy);
    }
  });

  it("matches OpenAPI paths and parameter names and publishes externalDocs", async () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    const res = await getOpenApi(
      new NextRequest("https://example.test/api/v1/openapi.json"),
    );
    expect(res.status).toBe(200);
    const spec = (await res.json()) as {
      externalDocs?: { url?: string };
      paths: Record<
        string,
        {
          get: {
            parameters?: Array<{ name: string; in: string }>;
          };
        }
      >;
    };

    expect(spec.externalDocs?.url).toBe("https://researchjfk.ai/docs/api");

    const openApiPaths = Object.keys(spec.paths).sort();
    const documentedRelativePaths = PUBLIC_API_DOCS.filter(
      (doc) => doc.relativePath !== "/openapi.json",
    )
      .map((doc) => doc.relativePath)
      .sort();
    expect(documentedRelativePaths).toEqual(openApiPaths);

    for (const openApiPath of openApiPaths) {
      const doc = PUBLIC_API_DOCS.find((d) => d.relativePath === openApiPath)!;
      const specParams = (spec.paths[openApiPath].get.parameters ?? [])
        .map((p) => `${p.in}:${p.name}`)
        .sort();
      const docParams = doc.params
        .map((p) => `${p.location}:${p.name}`)
        .sort();
      expect(docParams, openApiPath).toEqual(specParams);
    }
  });

  it("keeps documentType buckets and middleware throttles synced with runtime code", () => {
    expect(DOCUMENT_TYPE_BUCKETS).toEqual(Object.keys(DOCUMENT_TYPE_LABELS));

    const documentsDoc = PUBLIC_API_DOCS.find((d) => d.id === "documents")!;
    const docTypeParam = documentsDoc.params.find(
      (p) => p.name === "documentType",
    )!;
    for (const bucket of Object.keys(DOCUMENT_TYPE_LABELS)) {
      expect(docTypeParam.note).toContain(bucket);
    }

    const docRule = readCostRateLimitRule("/api/v1/documents", {})!;
    const semRule = readCostRateLimitRule("/api/v1/search/semantic", {})!;
    expect(documentsDoc.middlewareThrottle?.maxRequests).toBe(
      docRule.maxRequests,
    );
    expect(
      PUBLIC_API_DOCS.find((d) => d.id === "document-by-naid")
        ?.middlewareThrottle?.key,
    ).toBe(docRule.key);
    expect(
      PUBLIC_API_DOCS.find((d) => d.id === "semantic-search")
        ?.middlewareThrottle?.maxRequests,
    ).toBe(semRule.maxRequests);
    expect(
      PUBLIC_API_DOCS.find((d) => d.id === "entities")?.middlewareThrottle,
    ).toBeNull();
    expect(
      PUBLIC_API_DOCS.find((d) => d.id === "openapi")?.middlewareThrottle,
    ).toBeNull();
  });

  it("syncs /api/docs HTML with shared docs and avoids keyed browser try links", async () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    const res = await getDocsHtml();
    expect(res.status).toBe(200);
    const html = await res.text();

    expect(html).toContain("releaseSet");
    expect(html).toContain("documentType");
    expect(html).toContain("notes");
    expect(html).toContain("form");
    expect(html).toContain("summary");
    expect(html).toContain("sort");
    expect(html).toContain("20 req / min");
    expect(html).toContain("10 req / min");
    expect(html).toContain("JSON 403/429 with CORS headers; keyed requests skip UA block");
    expect(html).toContain("https://researchjfk.ai/docs/api");
    expect(html).toContain("https://researchjfk.ai/docs/ai-agents");
    expect(html).not.toContain("try →");
    expect(html).not.toMatch(/href="[^"]*\/api\/v1\/documents/);
    expect(html).toContain("Open JSON →");

    const docsEntry = PUBLIC_API_DOCS.find((d) => d.id === "documents")!;
    expect(buildCurlExample("https://researchjfk.ai", docsEntry)).toContain(
      "Authorization: Bearer $JFKRC_API_KEY",
    );
  });

  it("preserves anti-crawling rules and links /docs/ai-agents in /llms.txt", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "");
    vi.stubEnv("JFK_ARCHIVE_ENABLED", "");
    const res = getLlmsTxt();
    const text = await res.text();

    expect(text).toContain("Do not crawl");
    expect(text).toContain("Offline archive access is closed.");
    expect(text).toContain("https://researchjfk.ai/docs/ai-agents");
    expect(text).toContain("https://researchjfk.ai/api/v1/openapi.json");
  });

  it("documents Retry-After and X-RateLimit-* for both 429 layers", () => {
    const entry429 = PUBLIC_API_STATUS_CODES.find((entry) => entry.code === "429");
    expect(entry429).toBeDefined();
    const [routeSentence, middlewareSentence] = entry429!.detail.split("Upstream middleware");
    expect(routeSentence).toContain("Retry-After");
    expect(routeSentence).toContain("X-RateLimit-*");
    expect(routeSentence).toContain("CORS headers");
    expect(middlewareSentence).toContain("Retry-After");
    expect(middlewareSentence).toContain("X-RateLimit-*");
    expect(middlewareSentence).toContain("CORS headers");
  });
});
